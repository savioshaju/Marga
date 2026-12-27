import {certificateQuery,wantsUpdate,nextStep} from "./updates";
import {unknown} from "./messages";
import {composeWithFlashLite} from "./flash-lite";
import {searchGovernment,verifyPublishedLine} from "./web";
import {localAnswer,type Question} from "./local";
import {localize} from "./localize";
import {readJson} from "./bounded";
import {vectorStore,geminiKey,preferredEncoder} from "./vectors.mjs";
import {embeddingReady} from "./e5.mjs";
import type {SemanticSearch} from "./hybrid";
import records from "./government.json";

export type RagInput = Question & {visitorId:string};

// Sensitive turns stay local. Strip other numbers before embedding, preserving
// exact form identifiers for BM25. No visitor ID goes to the embedding API.
function maskedQuery(text:string) {
  if(/@|https?:|www\.|\b(?:otp|password|pan|phone|mobile|aadhaar|aadhar|account|reference|name is|address|registration number)\b|(?:\p{Nd}[\s()./-]*){4,}|[a-z]{2,}\d{2}/iu.test(text)) return;
  return text.replace(/\bform\s*[-:]?\s*(?:1\s*-?\s*a\b|[12]\b)|\p{Nd}+/gu,
    match=>match.startsWith("form")?match:" ");
}

export async function answerQuestion(input:RagInput,signal=AbortSignal.timeout(14000)) {
  const {question,visitorId}=input;
  let retrieval:"local"|"hybrid"|"degraded"="local";
  let embeddingModel:string|undefined;
  const encoderChoice=preferredEncoder();
  // Do not send disputed guidance to an external model, even for vector search.
  const preview=await localAnswer(input);
  const disputed=preview.status==="confirm";
  const refs=preview.cards.map(card=>card.source);
  const intent=disputed && refs.length===1 && refs[0]==="gov-licence-fee@1" ? "fee"
    : disputed && refs.length===2 && refs.includes("gov-licence-medical-age@1") &&
      refs.includes("gov-licence-medical-portal@1") ? "medical" : undefined;
  const search:SemanticSearch=async(text,service,place)=>{
    if(!maskedQuery(question)) return new Map();
    const safe=maskedQuery(text);
    if(!safe) return new Map();
    const preferred=disputed?"e5":encoderChoice;
    for(const encoder of preferred==="gemini"?["gemini","e5"]:["e5"]) {
      if(signal.aborted) break;
      try {
        const timeout=encoder==="gemini"?3500:embeddingReady()?3000:7500;
        const scores=await vectorStore(records,false,null,encoder).search(safe,service,place,
          AbortSignal.any([signal,AbortSignal.timeout(timeout)]),intent);
        embeddingModel=encoder;
        retrieval="hybrid";
        return scores;
      } catch {
        // A missing Gemini collection, quota error or timeout must not disable E5.
      }
    }
    retrieval="degraded";
    return new Map();
  };
  const answer=await localAnswer(input,search);
  const mode=retrieval as "local"|"hybrid"|"degraded";
  const local={...answer,retrieval:mode,
    ...(mode==="hybrid"?{embeddingModel,vectorBackend:process.env.QDRANT_URL?"qdrant":"memory"}:{})};
  const fresh=wantsUpdate(question);
  const missing=answer.status==="unavailable";
  const uncertain={...local,text:unknown[answer.lang]+" "+nextStep(answer.lang),
    status:"unavailable" as const,claims:[],cards:[],answeredBy:"template" as const};
  const national=answer.cards.some(c=>c.source.startsWith("national-"));
  if(("refusal" in answer && answer.refusal && answer.refusal!=="not_covered") || signal.aborted) return local;
  if(answer.status==="clarify" || answer.status==="confirm") return local;
  if(answer.answeredBy==="directory" && !fresh && !certificateQuery(question)) return local;
  const lookup=certificateQuery(question,input.place==="IN-KL");
  if(fresh || (lookup && (missing || answer.answeredBy==="directory")) ||
      (missing && (!input.place || /\b(?:itr[ -]?1|income tax return)\b/i.test(question)))) {
    // A known intent lets a freshness request in any speech language use the same live table.
    const ref=answer.cards.length===1 ? answer.cards[0].source : "";
    const verifiedIntent=fresh && !lookup && !/[a-z]{3}/i.test(question) &&
      (ref==="gov-income-days@1" || ref==="gov-income-validity@1");
    const query=verifiedIntent ? "Kerala income certificate "+(ref==="gov-income-days@1"?"time":"validity") : question;
    const web=await searchGovernment(query,signal,input.place==="IN-KL");
    if(!web && fresh && !lookup && answer.status==="found" && answer.cards.length===1 &&
        await verifyPublishedLine(answer.cards[0],signal)) {
      const checked=new Date().toISOString().slice(0,10);
      return {...local,answeredBy:"government" as const,cards:[{...answer.cards[0],lastChecked:checked}]};
    }
    if(!web) return lookup || (fresh && (!missing || /certificate|passport|licen[cs]e|aadhaar|scholarship|tax|itr|\bpan\b/i.test(question))) ? uncertain : local;
    const localized=localize(web,answer.lang);
    if(!localized.claims.length) return uncertain;
    return {...web,...localized,detectedLang:answer.detectedLang,retrieval:"local" as const};
  }
  if(answer.status!=="found" || !answer.claims.length || !maskedQuery(national ? question.replace(/\b(pan|aadhaar|aadhar)\b/gi,"") : question)) return local;
  const key=geminiKey();
  if(key) {
    const text=await composeWithFlashLite(answer,key,signal);
    return text ? {...local,text,answeredBy:"flash_lite" as const} : local;
  }
  const url=process.env.SAVIO_AI_URL;
  if(!url || national) return local;

  // Keep the raw question local. Savio's keyword shortcuts inspect text, not rules.
  const request = {
    job: "write", lang: answer.lang, visitorId, options: [], image: null,
    disabledModels: ["gemma", "groq", "sarvam"],
    rules: answer.claims.map(c => JSON.stringify(c)),
    text: "Compose the reply using every supplied text field verbatim in order. Separate fields with spaces or newlines. Output only the reply, without IDs or commentary.",
  };
  try {
    const response = await fetch(url, {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify(request), signal: AbortSignal.any([signal,AbortSignal.timeout(5500)]),
      redirect: "error", cache: "no-store",
    });
    if (!response.ok) return local;
    const data = await readJson(response,32768);
    if (!["flash_lite", "saved"].includes(data?.answeredBy) ||
        typeof data.text !== "string") return local;
    const text = data.text.trim();
    // Spoken government guidance must keep every verified claim and citation.
    const normalize = (s: string) => s.replace(/\s+/gu, " ");
    if (normalize(text) !== normalize(answer.text)) return local;
    return {...local, text, answeredBy: data.answeredBy as "flash_lite" | "saved"};
  } catch {
    return local;
  }
}

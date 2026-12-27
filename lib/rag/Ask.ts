import {certificateQuery,wantsUpdate,nextStep,needsCertificateState} from "@/language-demo/lib/sources/updates";
import {unknown} from "@/language-demo/lib/sources/messages";
import {runTurn as plan,type TurnResult} from "@/lib/agent";
import {hidePrivate} from "@/lib/agent/parts";
import {isLang} from "@/components/words/languages";
import {findRefusal} from "./Safety";
import {localAnswer,type Question} from "@/language-demo/lib/sources/local";
import type {answerQuestion} from "@/language-demo/lib/sources/rag";
import {stateReply,mentionedPlaces} from "@/language-demo/lib/sources/places";
import {nationalTopic} from "@/language-demo/lib/sources/national";
import {remember} from "./Cards";
export * from "@/lib/agent";

const pending=new Map<string,string>();
const resolved=new WeakMap<object,string>();
type Answer=Awaited<ReturnType<typeof answerQuestion>>;

export async function runTurn(...args:Parameters<typeof plan>):Promise<TurnResult> {
  const [message,before,options]=args;
  if(!message.text || !["typed","spoken"].includes(message.from) || message.paper || message.reading)
    return plan(...args);
  const masked=hidePrivate(message.text);
  let question=resolved.get(message)??masked.text.trim();
  const last=pending.get(before.id);
  pending.delete(before.id);
  const state=stateReply(question);
  if(last && state) { question=last+" "+state; resolved.set(message,question); }
  const refusal=findRefusal(masked);
  if(masked.hidden.length || (refusal && refusal!=="not_covered") || !question || question.length>512)
    return plan(...args);
  const asks=!!(last && state) || /[?？]$|^(how|what|which|when|where|who|why|can i|do i|is there|tell me|show me)\b/i.test(question);
  // Leave journey details and answers to the planner, even if they mention a service.
  if(!nationalTopic(question) && (before.service==="scholarship" || /scholarship|college|छात्रवृत्ति|സ്കോളർഷിപ്പ്/i.test(question) ||
    (!asks && !/passport|tax|itr|पासपोर्ट|പാസ്പോർട്ട്|आयकर/i.test(question) && (/\p{Nd}|\b(my|i need|i want|i have|i am|expired|renew my|ago)\b/iu.test(question) || before.service))))
    return plan(...args);
  const input:Question={question,lang:options?.firstWords?undefined:before.lang,
    place:before.place==="IN-KL" && !mentionedPlaces(question).size?"IN-KL":undefined,previousLang:before.lang,defaultLang:before.lang,
    service:before.service==="income_certificate" || before.service==="licence_renewal"?before.service:undefined};
  const local=await localAnswer(input);
  if(local.status==="clarify" && (local.service || needsCertificateState(question)) && !/[@:]|\p{Nd}{4}/u.test(question)) {
    pending.clear();
    pending.set(before.id,question);
  }
  const lookup=needsCertificateState(question) || wantsUpdate(question) || !!certificateQuery(question,input.place==="IN-KL");
  if(!lookup && !asks && !local.claims.length && !refusal && !(local.status==="clarify" && local.service)) return plan(...args);
  let result:Answer|typeof local=local;
  // No personal text is needed to serve a refusal or an unknown topic.
  if(wantsUpdate(question) && local.status!=="clarify" && local.status!=="confirm") {
    result={...local,claims:[],cards:[],status:"unavailable",text:unknown[local.lang]+" "+nextStep(local.lang)};
  }
  if(local.status!=="clarify" && (!refusal || refusal==="not_covered") && (lookup || local.service || local.cards.some(c=>c.source.startsWith("national-")) || /ITR[ -]?1|income tax return|Hyderabad|Ahmedabad|Telangana|Gujarat|तेलंगाना|తెలంగాణ|ગુજરાત/i.test(question) || local.status==="unavailable" && mentionedPlaces(question).size>0) &&
    !/@|https?:|(?:\p{Nd}[\s()./-]*){4,}|\b(name is|account|phone|mobile|address|registration number)\b/iu.test(question)) {
    try {
      const response=await fetch("/api/rag",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...input,visitorId:crypto.randomUUID()}),signal:AbortSignal.timeout(14000)});
      if(response.ok) result=await response.json() as Answer;
    } catch { /* The verified catalogue remains available offline. */ }
  }
  const retrievalInfo = "retrieval" in result
    ? [result.retrieval, "embeddingModel" in result && result.embeddingModel,
        "vectorBackend" in result && result.vectorBackend, result.answeredBy].filter(Boolean).join(" · ")
    : "local";
  remember(result.cards);
  const sources=[...new Set(result.claims.flatMap(c=>c.sources))];
  const text=result.text;
  const lang=isLang(result.lang)?result.lang:before.lang;
  const move=result.status==="clarify"?"ask":sources.length?"plan":"refuse";
  return {journey:{...before,lang},need:{kind:"done"},lines:[{key:null,text,sources}],
    reply:{text,textKey:null,lang,move,refusal:sources.length?null:refusal??null,buttons:[],sources,movesUsed:1,
      steps:[{step:"mask",result:"none",by:"code"},{step:"language",result:result.lang,by:"code"},
        {step:"service",result:result.service??"none",by:"code"},
        {step:"sources",retrievalInfo,result:sources.join(" ")||"none",by:"code"},{step:"move",result:move,by:"code"},
        {step:"write",result:result.lang,by:"code"},{step:"verify",result:String(sources.length),by:"code"}]}};
}

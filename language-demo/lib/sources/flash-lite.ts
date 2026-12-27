import {readJson} from "./bounded";
import type {GroundedAnswer} from "./answer";

const endpoint="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

// Only approved localized text is sent. Citation IDs, ordering and evidence stay local.
export async function composeWithFlashLite(answer:GroundedAnswer,key:string,signal:AbortSignal) {
  const claims=answer.claims.map(claim=>claim.text);
  const request={
    systemInstruction:{parts:[{text:"Compose a readable public-service answer in the supplied language. Use every approved statement verbatim, once, in order. Choose paragraph breaks for readability. For multiple statements you may instead use one bullet per statement prefixed by • and a space. Return plain text only. Do not add facts, headings, citations or commentary."}]},
    contents:[{role:"user",parts:[{text:JSON.stringify({language:answer.lang,statements:claims})}]}],
    generationConfig:{maxOutputTokens:2048}
  };
  try {
    const response=await fetch(endpoint,{
      method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify(request),redirect:"error",cache:"no-store",
      signal:AbortSignal.any([signal,AbortSignal.timeout(5500)])
    });
    if(!response.ok) return;
    const data=await readJson(response,32768);
    const candidate=data?.candidates?.[0];
    if(candidate?.finishReason!=="STOP" || signal.aborted) return;
    const parts=candidate.content?.parts;
    if(!Array.isArray(parts)) return;
    const text=parts.filter(p=>!p?.thought && typeof p?.text==="string").map(p=>p.text).join("").trim();
    const normalize=(s:string)=>s.trim().replace(/\s+/gu," ");
    if(text && normalize(text)===normalize(answer.text)) return text;
    // Compare the entire list, including item boundaries. Reject reordered or missing facts.
    const lines=text.split(/\r?\n/);
    if(claims.length>1 && lines.length===claims.length &&
      lines.every((line,i)=>normalize(line)==="• "+normalize(claims[i]))) return text;
  } catch {
    // Transport, timeout and invalid responses all preserve the local answer.
  }
}

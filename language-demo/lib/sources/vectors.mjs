// Node only. Both the indexer and the query path must use the same model,
// dimensionality and corpus. Do not accept text or URLs from vector payloads.
import {createHash} from "node:crypto";
import intents from "./e5-intents.json" with {type:"json"};
import {localEmbedding,revision} from "./e5.mjs";

const hash=value=>createHash("sha256").update(value).digest("hex");

// The default demo catalogue fits in memory. Share passage embeddings across requests.
const passages=new Map();

export function geminiKey() {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GEMINI_API?.trim();
}
export function preferredEncoder() {
  return geminiKey() && process.env.RAG_EMBEDDINGS!=="local" ? "gemini" : "e5";
}

export function vectorStore(records,write=false,managed=null,encoder=preferredEncoder()) {
  const endpointUrl=managed?.url ?? process.env.QDRANT_URL;
  const url=endpointUrl ? new URL(endpointUrl) : null;
  if(!url && write) throw Error("Configure QDRANT_URL");
  if(url && (url.username || url.password || url.search || url.hash ||
      (url.protocol!=="https:" && !(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname)))))
    throw Error("Use HTTPS or a loopback Qdrant URL");
  const apiKey=geminiKey();
  const gemini=encoder==="gemini";
  if(gemini && !apiKey) throw Error("Missing GEMINI_API_KEY");
  const model=gemini?"gemini-embedding-001":"multilingual-e5-small-"+revision;
  const dimensions=gemini?768:384;
  const key=managed?.writeKey || (write && process.env.QDRANT_WRITE_KEY) || process.env.QDRANT_API_KEY;
  const documents=records.filter(r=>!r.isSample && ["in_force","sources_differ"].includes(r.status))
    .map(r=>({
      ref:r.id+"@"+r.version,service:r.service,place:r.place,
      passage:[r.service.replaceAll("_"," "),r.section,r.plainRule,r.officialLine].join("\n"),
    })).sort((a,b)=>a.ref.localeCompare(b.ref,"en"));
  const digest=hash(JSON.stringify([model,dimensions,documents])).slice(0,20);
  const collection="marga_rules_"+digest;
  const endpoint=url?.href.replace(/\/$/,"")+"/collections/"+collection;

  async function qdrant(path,method,body,signal) {
    const response=await fetch(endpoint+path,{method,signal,redirect:"error",cache:"no-store",
      headers:{"Content-Type":"application/json",...(key?{"api-key":key}:{})},
      body:body && JSON.stringify(body)});
    if(!response.ok) throw Error("Qdrant returned "+response.status);
    const data=await response.json();
    if(data.status!=="ok") throw Error("Qdrant operation failed");
    return data.result;
  }

  async function embed(text,taskType,signal) {
    if(!gemini) return localEmbedding(text,taskType==="RETRIEVAL_QUERY",signal);
    const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":embedContent",{
      method:"POST",signal,redirect:"error",cache:"no-store",
      headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},
      body:JSON.stringify({taskType,content:{parts:[{text}]},outputDimensionality:dimensions}),
    });
    if(!response.ok) throw Error("Embedding request returned "+response.status);
    const vector=(await response.json()).embedding?.values;
    if(!Array.isArray(vector)||vector.length!==dimensions||!vector.every(Number.isFinite)||!vector.some(Boolean))
      throw Error("Invalid embedding");
    const norm=Math.hypot(...vector);
    return vector.map(n=>n/norm);
  }

  async function index(parent=undefined) {
    if(!write) throw Error("Read-only vector store");
    if(!documents.length || new Set(documents.map(d=>d.ref)).size!==documents.length)
      throw Error("Invalid rule references");
    const timeout=()=>parent ? AbortSignal.any([parent,AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000);
    const points=[];
    // Prepare every vector before publishing any points. Re-runs are idempotent.
    for(const [i,{passage,...payload}] of documents.entries()) {
      const vector=await embed(passage,"RETRIEVAL_DOCUMENT",timeout());
      points.push({id:i+1,vector,payload});
    }
    if(!(await qdrant("/exists","GET",undefined,timeout())).exists) {
      await qdrant("","PUT",{vectors:{size:dimensions,distance:"Cosine"}},timeout());
      for(const field_name of ["place","service"])
        await qdrant("/index?wait=true","PUT",{field_name,field_schema:"keyword"},timeout());
    }
    await qdrant("/points?wait=true","PUT",{points},timeout());
    const {count}=await qdrant("/points/count","POST",{exact:true},timeout());
    if(count!==documents.length) throw Error("Incomplete collection");
    return {collection,count};
  }

  /** @param {"fee"|"medical"} [intent] */
  async function search(text,service,place,signal,intent) {
    // Only use a fixed vector for a single unambiguous, locally identified intent.
    // All candidates still go through jurisdiction filtering and reference checks.
    const cached = !gemini && url && service==="licence_renewal" && intents.revision===revision &&
      (intent==="fee" || intent==="medical") ? intents.queries[intent].vector : undefined;
    const query=cached?.length===dimensions && cached.every(Number.isFinite)
      ? cached : await embed(text,"RETRIEVAL_QUERY",signal);
    const places=place==="IN"?["IN"]:["IN","IN-KL"];
    if(!url) {
      // Keep the two encoders in separate caches. Normalize both before cosine scoring.
      const matches=[];
      for(const doc of documents) {
        if(doc.service!==service || !places.includes(doc.place)) continue;
        signal.throwIfAborted();
        const cacheKey=collection+":"+doc.ref;
        if(!passages.has(cacheKey)) {
          passages.set(cacheKey,embed(doc.passage,"RETRIEVAL_DOCUMENT",signal)
            .catch(error=>{passages.delete(cacheKey);throw error}));
        }
        const vec=await passages.get(cacheKey);
        signal.throwIfAborted();
        const score=vec.reduce((sum,n,i)=>sum+n*query[i],0);
        if(score>=0.55) matches.push([doc.ref.split("@")[0],Math.min(1,score)]);
      }
      return new Map(matches.sort((a,b)=>b[1]-a[1]).slice(0,8));
    }
    const {points}=await qdrant("/points/query","POST",{
      query,filter:{must:[{key:"service",match:{value:service}},{key:"place",match:{any:places}}]},
      limit:8,score_threshold:0.55,with_payload:["ref","service","place"],with_vector:false,
    },signal);
    const scores=new Map();
    for(const {payload,score} of points) {
      const doc=documents.find(d=>d.ref===payload?.ref);
      if(doc && doc.service===service && payload.service===service && doc.place===payload.place &&
        places.includes(doc.place) && Number.isFinite(score) && score>=0.55 && score<=1.00001)
        scores.set(doc.ref.split("@")[0],Math.min(score,1));
    }
    return scores;
  }
  return {index,search,collection};
}

import {certificateQuery,certificateText,faq,tableLine,wantsUpdate,withoutFreshness} from "./updates";
import {nationalCard} from "./national";
import {queueReview,reviewed} from "./review";
import {canonicalQuery} from "./directory";
import {mentionedPlaces} from "./places";
import rules from "./government.json";
import type {Retrieval} from "./retrieve";

// Only fixed government searches and reviewed destinations. Never send user text,
// follow arbitrary result links, or use search snippets as evidence.
const portals = {
  Hyderabad: "https://hyderabad.telangana.gov.in/",
  Ahmedabad: "https://ahmedabad.nic.in/",
};
async function read(url:string, signal:AbortSignal) {
  const response=await fetch(url,{signal,redirect:"error",cache:"no-store"});
  if(!response.ok || !response.headers.get("content-type")?.includes("text/html") || !response.body) return "";
  const decoder=new TextDecoder();
  let html="", size=0;
  const reader=response.body.getReader();
  for(;;){
    const {done,value}=await reader.read();
    if(done) break;
    if((size+=value.length)>1_500_000){await reader.cancel();return "";}
    html+=decoder.decode(value,{stream:true});
  }
  return (html+decoder.decode()).replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,"");
}

export async function searchGovernment(raw:string,parent?:AbortSignal,keralaContext=false) {
  const question=withoutFreshness(raw);
  const request=certificateQuery(question,keralaContext);
  if(request) {
    try {
      const signal=AbortSignal.any([parent??new AbortController().signal,AbortSignal.timeout(6000)]);
      const line=tableLine(await read(faq,signal),request.title,request.validity);
      const text=line && certificateText(line,"en");
      if(!line || !text) return;
      const checked=new Date().toISOString();
      const id="Kerala-"+request.title.replaceAll(" ","-")+"-"+(request.validity?"validity":"days");
      const source="web-"+id;
      await queueReview({id,url:faq,line,text,checked});
      const card:Retrieval["cards"][number]={source,url:faq,officialLine:line,officialLang:"en",
        section:"Kerala eDistrict · "+request.title,notes:"Live government table",
        summary:null,translation:null,status:null,isSample:false,beingChecked:false,confirmWithOffice:false,
        lastChecked:checked.slice(0,10)};
      return {text,claims:[{text,sources:[source]}],cards:[card],status:"found" as const,service:null,
        lang:"en" as const,detectedLang:"en" as const,answeredBy:"government" as const};
    } catch { return; }
  }
  if(/\b(?:itr[ -]?1|income tax return)\b/i.test(question) && /\b(?:attach|upload|enclose|attachments?)\b/i.test(question) && !/\b(?:gst|itr[ -]?[2-9]|refund|fee|rate|deadline)\b/i.test(question)) {
    const card=nationalCard("tax");
    try {
      const signal=AbortSignal.any([parent??new AbortController().signal,AbortSignal.timeout(6500)]);
      const plain=(await read(card.url!,signal)).replace(/<[^>]*>/g," ").replace(/&nbsp;|\s+/g," ").replace(/\s+/g," ");
      const line="ITR forms are annexure-less forms";
      if(!plain.includes(line) || !plain.includes(card.officialLine)) return;
      const checked=new Date().toISOString();
      await queueReview({id:"ITR-attachments",url:card.url!,line,text:card.officialLine,checked});
      const source="web-ITR-attachments";
      const text="Keep supporting documents for your records. Do not attach them to ITR-1.";
      return {text,claims:[{text,sources:[source]}],cards:[{...card,source,lastChecked:checked.slice(0,10),officialLine:line+" … "+card.officialLine}],status:"found" as const,service:null,lang:"en" as const,detectedLang:"en" as const,answeredBy:"government" as const};
    } catch { return; }
  }
  const q=canonicalQuery(question);
  const locations=mentionedPlaces(q);
  if(!locations.size || [...locations].some(l=>!["telangana","hyderabad","gujarat","ahmedabad"].includes(l))) return;
  // Only complete recognized queries may initiate an outbound lookup.
  if(q.replace(/\b(?:income|certificate|telangana|gujarat|hyderabad|ahmedabad|time|days?|how|long|duration|fees?|cost|charges?|forms?|apply|application|portal|download|where|in|for|of|to|i|my|the|a|an|do|does|can|is|what|processing|much|take|many|please|online|district)\b/g,"")
    .replace(/कितन[ेाी]|है|क्या|എത്ര|எவ்வளவு|ఎంత|ಎಷ್ಟು|কত|किती|કેટલી|ਕਿੰਨੀ|କେତେ/gu,"").match(/[\p{L}\p{M}\p{N}]/u)) return;
  const ts=/\b(tel[ae]ngana|hyderabad)\b|తెలంగాణ|तेलंगाना/.test(q);
  const gj=/\b(guj[ae]?rat|ahmedabad)\b|ગુજરાત|गुजरात/.test(q);
  if(ts===gj || !/\bincome certificate\b/.test(q) || /\b(kerala|licen[cs]e|scholarship|agricultur\w*|caste|valid\w*|renew\w*|documents?|status|eligib\w*|tax|surat|warangal|rajkot|vadodara)\b/.test(q)) return;
  const time=/\b(time|days?|how long|duration)\b/.test(q);
  const fee=/\b(fees?|cost|charges?)\b/.test(q);
  const apply=/\b(forms?|apply|application|portal|download|where)\b/.test(q);
  if([time,fee,apply].filter(Boolean).length!==1 || (ts && !apply)) return;
  const district=ts?"Hyderabad":"Ahmedabad";
  const base=portals[district];
  const entry=base+(ts?"forms/":"service/income-certificate/");
  const url=apply?entry:"https://ahmedabad.gujarat.gov.in/salary-certificate";
  const id=district+"-"+(apply?"apply":time?"time":"fee");
  const saved=wantsUpdate(raw)?undefined:reviewed(id,url);
  let line=saved?.line, text=saved?.text;
  const deadline=AbortSignal.timeout(10500);
  const signal=parent?AbortSignal.any([parent,deadline]):deadline;
  try {
    if(!saved){
    const results=await read(base+"?s=income+certificate",signal);
    if(!results.includes('href="'+entry+'"')) return;
    const html=await read(url,signal);
    const plain=html.replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ");
    if(ts){
      line=plain.match(/Form 17 [–-] Application for INCOME CERTIFICATE/i)?.[0];
      text="Hyderabad district, Telangana lists Form 17 for income certificate applications. Open the district forms page below.";
    } else if(apply){
      line=plain.match(/Visit\s*:\s*https:\/\/www\.digitalgujarat\.gov\.in\/Citizen\/CitizenService\.aspx/)?.[0];
      if(!plain.includes("Income Certificate") || !plain.includes("Mamlatdar Office")) return;
      text="Ahmedabad district, Gujarat directs income certificate applicants to Digital Gujarat and lists the Mamlatdar Office.";
    } else {
      if(!plain.includes("આવક અંગેનું પ્રમાણપત્ર") || !plain.includes("District Ahmedabad")) return;
      line=plain.match(/નિકાલની સમય મર્યાદા કુલ ૧ દિવસ\. ફી રુ\. ૨૦\/-/)?.[0];
      text="The Ahmedabad collectorate in Gujarat lists "+(time?"a processing time of 1 day":"a fee of ₹20")+" for an income certificate. Check with your district if you live elsewhere.";
    }
    }
    if(!line || !text) return;
    const checked=saved?.checked??new Date().toISOString();
    if(!saved) await queueReview({id,url,line,text,checked});
    const source="web-"+id;
    const card:Retrieval["cards"][number]={source,url,officialLine:line,officialLang:apply?"en":"gu",
      section:district+" district · Income certificate",notes:saved?"Reviewed district guidance":"Live government page · District guidance only",
      summary:null,translation:null,status:null,isSample:false,beingChecked:false,confirmWithOffice:false,
      lastChecked:checked.slice(0,10)};
    return {text,claims:[{text,sources:[source]}],cards:[card],status:"found" as const,
      service:null,lang:"en" as const,detectedLang:"en" as const,answeredBy:saved?"reviewed" as const:"government" as const};
  } catch { return; }
}

// Re-check the original curated HTML source. Never fetch URLs supplied by a client.
export async function verifyPublishedLine(card:Retrieval["cards"][number],parent:AbortSignal) {
  const rule=rules.find(r=>r.id+"@"+r.version===card.source);
  const entry=(["tax","aadhaar","pan","scholarship"] as const).map(nationalCard).find(c=>c.source===card.source);
  const published=entry??rule;
  if(!published?.url || published.url!==card.url || published.officialLine!==card.officialLine ||
    /\.pdf(?:#|$)/i.test(published.url) || card.isSample || card.confirmWithOffice) return false;
  try {
    const html=await read(published.url,AbortSignal.any([parent,AbortSignal.timeout(5000)]));
    const plain=html.replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ");
    if(rule?.id==="gov-income-documents") {
      return Array.from(html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)).some(([row])=>
        row.includes(">Income Certificate<") && row.includes("-"+rule.officialLine+"<"));
    }
    return published.officialLine.length>=35 && plain.includes(published.officialLine);
  } catch { return false; }
}

import records from "./services.json";
import type {Retrieval} from "./retrieve";

export const states=[...new Set(records.map(r=>r.state))].sort();
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const includes=(q:string,value:string)=>(" "+q+" ").includes(" "+normalize(value)+" ");
const places=[...new Set(records.map(r=>r.district).filter((x):x is string=>!!x))];

export function directoryAnswer(question:string) {
  if(question.length>512 || /[^\x00-\x7f]/.test(question)) return;
  let q=normalize(question).replace(/\btelengana\b/g,"telangana").replace(/\bgujrat\b/g,"gujarat")
    .replace(/\bmysore\b/g,"mysuru").replace(/\borissa\b/g,"odisha");
  const districts=places.filter(d=>includes(q,d));
  const named=states.filter(s=>includes(q,s));
  if(named.length>1 || districts.length>1 || (!named.length && !districts.length)) return;
  for(const p of [...named,...districts]) q=(" "+q+" ").replace(" "+normalize(p)+" "," ").trim();
  // Leave unknown qualifiers in the query. A generic directory link must not
  // substitute for a fee, deadline, eligibility rule or a different district.
  const exact=q.replace(/ (?:in|for)$/,"");
  q=q.replace(/\b(licen[cs]e)\b/g,"licence").replace(/\baadhar\b/g,"aadhaar")
    .replace(/\bland record\b/g,"land records").replace(/\b(official government websites?|government departments?|state government portal)\b/g,"government directory")
    .replace(/\b(ration card (grievance|complaint)|pds complaint)\b/g,"ration complaint")
    .replace(/\b(beneficiary list|ration card reports?)\b/g,"ration card list")
    .replace(/\b(where|how|do|does|can|i|we|you|a|an|my|the|in|of|from|to|for|on|at|is|online|official|please|state|find|view|get|apply|obtain|check|file|lodge|register|pay|show|me|link|website)\b/g," ");
  const key=(s:string)=>normalize(s).split(" ").sort().join(" ");
  const hits=records.filter(r=>(!named.length||named[0]===r.state) &&
    (!districts.length||districts[0]===r.district) && (exact===normalize(r.topic)||key(q)===key(r.topic)));
  if(hits.length!==1) return;
  const r=hits[0];
  const source="directory-"+r.id+"@1";
  const card:Retrieval["cards"][number]={
    source,section:[r.state,r.district,r.topic].filter(Boolean).join(" · "),
    url:r.url,officialLine:r.evidence,officialLang:"en",lastChecked:r.checked,
    notes:r.district?"District service listing. Other districts may use different procedures.":"State entry in the national directory.",
    status:null,isSample:false,translation:null,summary:null,beingChecked:false,confirmWithOffice:false,
  };
  return {status:"found" as const,service:null,lang:"en" as const,detectedLang:"en" as const,
    answeredBy:"directory" as const, text:r.answer,claims:[{text:r.answer,sources:[source]}],cards:[card]};
}

import records from "./services.json";
import type {Retrieval} from "./retrieve";

import {normalizePlaces,states} from "./places";
import phrases from "./phrases.json";
export {states};

// Translate only known phrases. Discarding every non-Latin token would turn
// an unsupported fee question into a generic listing.
const topics = new Set(records.map(r=>r.topic));
const aliases = new Map(Object.entries(phrases).filter(([key])=>topics.has(key)||["office","fee","time","apply","form"].includes(key))
  .flatMap(([key,values])=>Object.values(values).map(value=>[value.normalize("NFC"),key] as const)));
const pattern=new RegExp([...aliases.keys()].sort((a,b)=>b.length-a.length).join("|"),"gu");
export function canonicalQuery(question:string) {
  return normalizePlaces(question)
    .replace(/आय प्रमाणपत्र/g,"आय प्रमाण पत्र").replace(/जन्म प्रमाणपत्र/g,"जन्म प्रमाण पत्र")
    .replace(/வருமான சான்றிதழ்/g,"வருமானச் சான்றிதழ்").replace(/రేషన్ కార్డ్/g,"రేషన్ కార్డు")
    .replace(/റേഷൻ കാർഡ് ലിസ്റ്റ്/g,"റേഷൻ കാർഡ് പട്ടിക").replace(/राशन कार्ड की सूची/g,"राशन कार्ड सूची")
    .replace(pattern,m=>" "+aliases.get(m)+" ")
    .replace(/(?:^|\s)(?:में|की|का|के|लिए|मुझे|दिखाएं|दिखाएँ|कहाँ|देखें|कसे|मध्ये|ची|चे|चा|दाखवा|ലെ|യിൽ|ത്തിൽ|യിലെ|കാണിക്കുക|എവിടെ|இல்|ல்|த்தில்|లో|ನಲ್ಲಿ|ದಲ್ಲಿ|এর|তে|માં|ની|ਦਾ|ਦੀ|ਵਿੱਚ|ରେ|ର)(?=\s|[?।]|$)/gu," ")
    .replace(/\s+/g," ").trim();
}
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const includes=(q:string,value:string)=>(" "+q+" ").includes(" "+normalize(value)+" ");
const places=[...new Set(records.map(r=>r.district).filter((x):x is string=>!!x))];

export function directoryAnswer(question:string) {
  if(question.length>512) return;
  const canonical=canonicalQuery(question);
  if (/[^\x00-\x7f\p{P}]/u.test(canonical)) return;
  let q=normalize(canonical);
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

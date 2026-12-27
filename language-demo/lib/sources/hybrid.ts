import records from "./government.json";
import templates from "./answers.json";
import type { Service } from "./retrieve";

// Each row is an independently retrievable intent. A row may require a bundle
// of references (e.g. two conflicting age thresholds). Never rank the two
// sides of such a conflict against one another.
type Intent = {
  ids: string[];
  concepts: string[];
  phrases: string;
};
const income: Intent[] = [
  {ids:["days"], concepts:["days"], phrases:"turnaround timeline turnaround time delivery processing issue receive wait working days"},
  {ids:["validity"], concepts:["validity"], phrases:"expiry expiration lasts lifespan remain good for valid until usable"},
  {ids:["documents"], concepts:["docs","ration"], phrases:"paperwork checklist papers evidence supporting documents required enclosures"},
  {ids:["ration-upload"], concepts:["ration","upload"], phrases:"attach scan photocopy upload ration card"},
  {ids:["where"], concepts:["where"], phrases:"where apply application office website portal submit request department"},
];
const medical = ["medical-age","medical-portal"];
const licence: Intent[] = [
  {ids:["fee"], concepts:["fee"], phrases:"price charges pay money how much costs renewal fee tariff"},
  {ids:["window"], concepts:["early"], phrases:"how soon advance before early earliest renewal window"},
  {ids:["test-late"], concepts:["late"], phrases:"retest expired lapsed after delayed driving exam again"},
  {ids:["old-licence"], concepts:["old"], phrases:"bring original existing old licence"},
  {ids:["form-1"], concepts:["self"], phrases:"fitness declaration self declaration"},
  {ids:["form-2"], concepts:["form"], phrases:"which form renewal application"},
  {ids:["form-2-option"], concepts:["option"], phrases:"select tick checkbox option"},
  {ids:["where-form-1a"], concepts:["medical"], phrases:"download medical certificate"},
  {ids:["form-1a-examiner"], concepts:["medical","examiner"], phrases:"who can sign approved practitioner doctor examiner"},
  {ids:medical, concepts:["medical","age"], phrases:"mandatory medical certificate age required forty"},
  {ids:["old-licence","form-2","form-1",...medical], concepts:["docs"], phrases:"documents paperwork checklist papers enclosures"},
];

export type SemanticSearch=(text:string,service:Service,place:"IN"|"IN-KL")=>Promise<Map<string,number>>;
const tokens = (s:string) => s.normalize("NFC").toLowerCase()
  .replace(/\bform\s*[-:]?\s*(\d+)(?:\s*-?\s*(a)\b)?/g," form$1$2 ")
  .match(/form\d+a?|[\p{L}\p{M}]+/gu) ?? [];
function buildIndex(service:Service, intents:Intent[]) {
  const prefix = service==="income_certificate" ? "income-" : "licence-";
  const df = new Map<string,number>();
  const docs = intents.map(intent=>{
    const key = (prefix+intent.ids[0]) as keyof typeof templates;
    const rule = records.find(r=>r.id==="gov-"+key)!;
    const words = tokens([intent.phrases,rule.plainRule,rule.officialLine,...Object.values(templates[key])].join(" "));
    const tf = new Map<string,number>();
    for(const word of words) tf.set(word,(tf.get(word)??0)+1);
    for(const word of tf.keys()) df.set(word,(df.get(word)??0)+1);
    return {...intent,rule,tf,length:words.length};
  });
  const average = docs.reduce((sum,d)=>sum+d.length,0)/docs.length;
  return (query:string, concepts:ReadonlySet<string>, semantic:ReadonlyMap<string,number>,place:"IN"|"IN-KL")=>{
    const words = new Set(tokens(query));
    // Never let "Form 1A" outweigh the actual question about its age
    // threshold or examiner. The same applies to uploads vs document lists.
    const specific=["age","examiner","upload"].find(c=>concepts.has(c));
    const ranked = docs.filter(d=>(d.rule.place==="IN"||d.rule.place===place) &&
      (!specific || d.concepts.includes(specific))).map(doc=>{
      // BM25 over approved wording, plus cosine similarity in a shared
      // multilingual concept space. Surface overlap alone cannot prove intent.
      let bm25 = 0;
      for(const word of words) {
        const count = doc.tf.get(word);
        if(!count) continue;
        const n = df.get(word)!;
        const idf = Math.log(1+(docs.length-n+0.5)/(n+0.5));
        bm25 += idf*count*2.2/(count+1.2*(0.25+0.75*doc.length/average));
      }
      const overlap = doc.concepts.filter(c=>concepts.has(c)).length;
      const cosine = overlap/Math.sqrt(doc.concepts.length*Math.max(1,concepts.size));
      const dense=semantic.get(doc.rule.id)??0;
      const lexical=bm25/(bm25+3);
      const score=0.55*cosine+0.25*lexical+0.2*dense;
      return {ids:doc.ids,cosine,score,dense,lexical,doc};
    }).sort((a,b)=>b.score-a.score);
    const [first,second] = ranked;
    if(!first) return [];
    if(!concepts.size) {
      // A paraphrase with no dictionary hit needs strong agreement between
      // independent retrievers and a clear lead over the runner-up.
      if(first.dense<0.8 || first.lexical<0.4 || first.score-(second?.score??0)<0.045 ||
        !["days","validity","where","docs","early","late"].includes(first.doc.concepts[0])) return [];
    } else if(first.cosine<0.65 || first.score-(second?.score??0)<0.04) return [];
    return [...first.ids];
  };
}

export const rankRules = {
  income_certificate:buildIndex("income_certificate",income),
  licence_renewal:buildIndex("licence_renewal",licence),
};

// One edit or an adjacent transposition on a long, unambiguous domain word.
// Never autocorrect a number, location, short acronym or form identifier.
const vocabulary = [
  "certificate","licence","license","income","renewal","validity","documents",
  "processing","duration","paperwork","expires","medical","driving","renew",
];
function near(a:string,b:string) {
  if(Math.abs(a.length-b.length)>1 || a[0]!==b[0]) return false;
  let i=0;
  while(i<a.length && a[i]===b[i]) i++;
  if(a.length!==b.length) return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
  return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
}
export function correctTerms(text:string) {
  return text.replace(/\b[a-z]{5,12}\b/g,word=>{
    if(vocabulary.includes(word)) return word;
    const matches=vocabulary.filter(v=>near(word,v));
    return matches.length===1 ? matches[0] : word;
  });
}

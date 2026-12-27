import {readFile} from "node:fs/promises";
import {join} from "node:path";

const root=process.argv[2]??".language-data/team-checkout/public/samples";
const read=async name=>JSON.parse(await readFile(join(root,name),"utf8"));
const counts=new Map();
for(let n=1;n<=12;n++){
  const id="sample-"+String(n).padStart(2,"0");
  const sample=await read(id+".json");
  const reading=await read(id+".reading.json");
  const lang=reading.docLang;
  const misses=sample.rightAnswers.filter(expected=>{
    const matches=reading.details.filter(d=>d.name===expected.name);
    return matches.length!==1 || JSON.stringify(matches[0].value)!==JSON.stringify(expected.value);
  });
  const ok=reading.isSample && reading.docLang===sample.docLang &&
    (id==="sample-10"?!reading.readable:reading.readable) && misses.length===0;
  const result=counts.get(lang)??{samples:0,passed:0,fields:0};
  result.samples++; result.passed+=Number(ok); result.fields+=sample.rightAnswers.length;
  counts.set(lang,result);
  console.log(id,lang,ok?"PASS":"REVIEW",misses.map(m=>m.name).join(","));
  if(!ok) process.exitCode=1;
}
console.table(Object.fromEntries(counts));
console.log("Saved readings only. No on-device OCR accuracy inferred.");
console.log("Untested languages:",["en","hi","ml","ta","te","kn","bn","mr","gu","pa","or"].filter(l=>!counts.has(l)));

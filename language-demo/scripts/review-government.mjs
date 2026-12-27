import {readFile,writeFile,rename} from "node:fs/promises";
import {strict as assert} from "node:assert";

// Run only after comparing the proposed answer with the original, checking
// jurisdiction, superseding notices and an independent government source.
const [id,confirmation]=process.argv.slice(2);
const pages=new Map([
  ["Hyderabad-apply","https://hyderabad.telangana.gov.in/forms/"],
  ["Ahmedabad-apply","https://ahmedabad.nic.in/service/income-certificate/"],
  ["Ahmedabad-time","https://ahmedabad.gujarat.gov.in/salary-certificate"],
  ["Ahmedabad-fee","https://ahmedabad.gujarat.gov.in/salary-certificate"],
]);
assert(pages.has(id),"Choose a pending review ID");
const file=".language-data/review/"+id+".json";
const {url,line,text,id:stored}=JSON.parse(await readFile(file,"utf8"));
assert.equal(stored,id);
assert.equal(url,pages.get(id));
assert(line && text);
const res=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(12000)});
assert(res.ok && res.headers.get("content-type")?.includes("text/html"));
const plain=(await res.text()).replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,"")
  .replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ");
assert(plain.includes(line),"The original evidence has changed. Review again.");
console.log({id,url,line,text});
if(confirmation!=="--reviewed"){
  console.log("Evidence matched. No change. Use --reviewed only after independent fact checking.");
}else{
  const db="lib/sources/approved-web.json";
  const records=JSON.parse(await readFile(db,"utf8")).filter(r=>r.id!==id);
  records.push({id,url,line,text,checked:new Date().toISOString()});
  await writeFile(db+".tmp",JSON.stringify(records,null,2)+"\n",{flag:"wx"});
  await rename(db+".tmp",db);
  await rename(file,file+"."+Date.now()+".reviewed");
}

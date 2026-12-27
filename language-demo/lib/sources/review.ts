import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import approved from "./approved-web.json";

export type Evidence = {id:string; url:string; line:string; text:string; checked:string};

export function reviewed(id:string,url:string):Evidence|undefined {
  const row=(approved as Evidence[]).find(r=>r.id===id && r.url===url);
  if(!row) return;
  const age=Date.now()-Date.parse(row.checked);
  return age>=0 && age<30*86400000 ? row : undefined;
}

// Only fixed, public fields from the extractor. A web request can never write to
// the trusted catalogue. Read-only deployments can still serve live results.
export async function queueReview(row:Evidence) {
  if(process.env.NODE_ENV==="test" || process.env.TEST_WORKER_INDEX!==undefined) return;
  if(!/^(?:(Hyderabad|Ahmedabad)-(apply|time|fee)|ITR-attachments|Kerala-[A-Za-z-]+-(days|validity))$/.test(row.id)) return;
  const dir=join(process.cwd(),".language-data","review");
  try {
    await mkdir(dir,{recursive:true});
    const hash=createHash("sha256").update(JSON.stringify([row.url,row.line,row.text])).digest("hex").slice(0,16);
    await writeFile(join(dir,row.id+"-"+hash+".json"),JSON.stringify(row,null,2)+"\n",{flag:"wx"});
  } catch (error) {
    if((error as NodeJS.ErrnoException).code!=="EEXIST") console.warn("Government source review queue unavailable");
  }
}

import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const base=new URL(process.argv.slice(2).find(arg=>!arg.startsWith("--")) || "http://localhost:3000");
const suggestions=JSON.parse(await readFile(new URL("../app/test/sources/suggestions.json",import.meta.url),"utf8"));
async function ask(question,lang="en") {
  const response=await fetch(new URL("/api/rag",base),{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({question,lang,visitorId:"root-check"}),
    signal:AbortSignal.timeout(30000),redirect:"error"
  });
  assert.equal(response.status,200,lang+" "+question);
  const answer=await response.json();
  assert.equal(answer.lang,lang);
  assert.ok(answer.text?.trim());
  return answer;
}

assert.equal((await ask("How long does an income certificate take?")).status,"clarify");
let count=0,generated=0;
for(const [lang,{questions}] of Object.entries(suggestions)) {
  for(const question of questions) {
    const answer=await ask(question,lang);
    assert.equal(answer.retrieval,"hybrid",lang+" "+question+" returned "+answer.retrieval);
    if(process.argv.includes("--gemini") && answer.status==="found") assert.equal(answer.embeddingModel,"gemini");
    if(process.argv.includes("--e5")) assert.equal(answer.embeddingModel,"e5");
    if(process.argv.includes("--qdrant")) assert.equal(answer.vectorBackend,"qdrant");
    assert.ok(answer.claims.length && answer.claims.every(claim=>claim.sources.length &&
      claim.sources.every(id=>answer.cards.some(c=>c.source===id && c.url?.startsWith("https://")))));
    if(answer.answeredBy==="flash_lite") generated++;
    count++;
  }
  const unknown=await ask("What is the price of a ticket to Mars?",lang);
  assert.equal(unknown.status,"unavailable");
  assert.ok(!unknown.cards.length && !unknown.claims.length);
}
if(process.argv.includes("--flash-lite")) assert.ok(generated>0,"No verified Flash-Lite answer. Check server credentials, quota and model access.");
console.log("Flash-Lite answers:",generated);
console.log("Passed state clarification,",count,"cited hybrid answers and unknowns in",Object.keys(suggestions).length,"languages.");

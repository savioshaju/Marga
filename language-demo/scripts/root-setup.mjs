// Run from the repository root before Next starts. No credentials or database writes.
import {cpSync,existsSync,readFileSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";

if (!existsSync("node_modules/next/package.json")) {
  console.log("Installing the locked root dependencies for first use...");
  execFileSync(process.execPath,[process.env.npm_execpath,"ci","--no-audit","--no-fund"],{stdio:"inherit"});
}
const {default:nextEnv}=await import("@next/env");
nextEnv.loadEnvConfig(process.cwd(),process.env.npm_lifecycle_event==="predev");
for (const name of ["audio","dictionaries","transliterate.mjs","spelling-rank.mjs"]) {
  cpSync("language-demo/public/"+name,"public/"+name,{recursive:true});
}
const css=readFileSync("language-demo/app/styles.css","utf8").replace(/:root|\bbody\b/g,":scope");
writeFileSync("lib/rag/tools.css","@scope (.kishan-tools) {\n"+css+"\n}\n");

const jobs=[import("./prepare-voices.mjs").catch(error=>{
  console.warn("Voice preparation failed. Saved audio is available.",error.message);
})];
// Always prepare E5 for failover, including Gemini deployments.
jobs.push(import("./prepare-embeddings.mjs").catch(error=>{
  console.warn("E5 backup unavailable. Keyword retrieval remains available.",error.message);
}));
await Promise.all(jobs);

// Node 22.18+ runs the same TypeScript used in the client. No network requests.
import { readFileSync, existsSync } from "node:fs";
import { findLanguage } from "../lib/language/detect.ts";
import queries from "../tests/queries.json" with {type:"json"};

const file = ".language-data/evaluation.jsonl";
const rows = existsSync(file) ? readFileSync(file,"utf8").trim().split("\n").map(line=>JSON.parse(line)) : [];
for (const [lang, tests] of Object.entries(queries)) {
  for (const text of tests) rows.push(["project",lang,text]);
}
const groups = new Map();
const times = [];
function score(name, match, high) {
  if (!groups.has(name)) groups.set(name, {n:0,correct:0,auto:0,right:0});
  const g = groups.get(name);
  g.n++;
  if (match) g.correct++;
  if (high) g.auto++;
  if (high && match) g.right++;
}
for (const [group,lang,text] of rows) {
  const start = performance.now();
  const guess = findLanguage(text);
  times.push(performance.now() - start);
  const match = lang === guess.lang;
  for (const name of [group, group + "/" + lang]) score(name,match,guess.sure === "high");
  if (group === "project" && (!match || guess.sure === "low")) {
    console.log(lang, text, "->", guess.lang, guess.sure);
  }
}
function pct(n,d) { return d ? (100*n/d).toFixed(2)+"%" : "-"; }
console.log("Group  rows  correct  top1  high  coverage  high-accuracy");
for (const [name,g] of [...groups].sort()) {
  console.log(name, g.n, g.correct, pct(g.correct,g.n),g.auto,pct(g.auto,g.n),pct(g.right,g.auto));
}
times.sort((a,b)=>a-b);
console.log("p95 ms", times[Math.floor(times.length*.95)].toFixed(3));
if (!existsSync(file)) console.log("Only project cases available. Run scripts/language-data.py for external evaluation.");

import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const sample = JSON.parse(await readFile(".language-data/xlit.json", "utf8"));
function distance(word, answer) {
  const expected = Array.from(answer.normalize("NFC"));
  let row = Array.from({length:expected.length+1}, (_,i)=>i);
  for (const c of word.normalize("NFC")) {
    const next = [row[0]+1];
    expected.forEach((e,i)=>next.push(Math.min(row[i]+Number(c!==e),row[i+1]+1,next[i]+1)));
    row = next;
  }
  return row.at(-1);
}

const browser = await chromium.launch({ channel:"chrome" });
try {
  const page = await browser.newPage();
  await page.route("**/benchmark", route=>route.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(new URL("/benchmark", process.env.BASE_URL || "http://127.0.0.1:3210").href);
  let total = 0, exact = 0, edits = 0, chars = 0, raw = 0, topFive = 0;
  for (const [lang, rows] of Object.entries(sample)) {
    const {output:outputs,candidates} = await page.evaluate(({lang, words})=>new Promise((resolve,reject)=>{
      const w = window.xlit ??= new Worker("/transliterate.mjs", {type:"module"});
      const timer = setTimeout(()=>reject(Error("Worker timeout")),180000);
      w.onerror = e=>reject(Error(e.message));
      w.onmessage = ({data})=>{
        clearTimeout(timer);
        if (data.error) reject(Error(data.error));
        else if (!data.dictionaryLoaded) reject(Error("Missing dictionary for "+lang));
        else resolve(data);
      };
      w.postMessage({id:lang,lang,words,inspect:true});
    }),{lang,words:rows.map(row=>row[0])});
    let hits = 0, errors = 0, length = 0, unranked = 0, covered = 0;
    rows.forEach(([,refs],i)=>{
      const match = x=>refs.some(r=>r.normalize("NFC")===x.text);
      unranked += Number(match(candidates[i][0]));
      covered += Number(candidates[i].some(match));
      const [d,n] = refs.map(ref=>[distance(outputs[i],ref),Array.from(ref.normalize("NFC")).length])
        .sort(([a],[b])=>a-b)[0];
      hits += Number(d===0);
      errors += d;
      length += n;
    });
    console.log(lang, hits+"/"+rows.length,"exact,", (100*errors/length).toFixed(2)+"% CER", {unranked,covered});
    raw+=unranked; topFive+=covered;
    exact+=hits; total+=rows.length; edits+=errors; chars+=length;
  }
  console.log("Total",exact+"/"+total,"exact,", (100*edits/chars).toFixed(2)+"% CER",{raw,topFive});
} finally {
  await browser.close();
}

import {chromium} from "playwright";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {mkdir,readFile,writeFile} from "node:fs/promises";
const team=resolve(process.env.MARGA_MAIN_DIR??process.env.MARGA_TEAM_DIR??".language-data/team-checkout");
const {createWorker,PSM}=createRequire(resolve(team,"package.json"))("tesseract.js");
const models={en:"eng",hi:"hin",ml:"mal",ta:"tam",te:"tel",kn:"kan",bn:"ben",mr:"mar",gu:"guj",pa:"pan",or:"ori"};
const cache=resolve(".language-data/ocr");
await mkdir(cache,{recursive:true});
const browser=await chromium.launch({channel:"chrome"});
const clean=s=>s.normalize("NFC").replace(/[\s\p{Cf}\p{P}]/gu,"");
const report=[];
try {
  const page=await browser.newPage({viewport:{width:1500,height:450}});
  await page.goto((process.env.KISHAN_URL??"http://127.0.0.1:3210")+"/test/language");
  const digitsWorker=await createWorker("eng",1,{cachePath:cache,langPath:"https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int"});
  try {
  await digitsWorker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_LINE,tessedit_char_whitelist:"0123456789/"});
  const titles=JSON.parse(await readFile("lib/sources/phrases.json","utf8"))["income certificate"];
  for(const [lang,model] of Object.entries(models)){
    const title=titles[lang]??"Income certificate";
    const expected=title+" 15/02/2027";
    // Only synthetic test text in installed web fonts. No citizen documents.
    await page.evaluate(async text=>{
      let paper=document.getElementById("ocr-test");
      if(!paper){
        paper=document.createElement("div");paper.id="ocr-test";
        paper.style.cssText="position:fixed;z-index:9999;inset:0 auto auto 0;padding:32px;font-size:48px;line-height:1.9;white-space:nowrap;background:white;color:black";
        document.body.appendChild(paper);
      }
      const [heading,date]=[text.slice(0,-10),text.slice(-10)];
      const digits=document.createElement("span");
      digits.textContent=date;
      paper.replaceChildren(heading,digits);
      paper.getBoundingClientRect();
      await document.fonts.ready;
    },expected);
    const image=await page.locator("#ocr-test").screenshot();
    const worker=await createWorker(model,1,{cachePath:cache,langPath:"https://cdn.jsdelivr.net/npm/@tesseract.js-data/"+model+"@1.0.0/4.0.0_best_int"});
    try {
      await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_LINE});
      const {data}=await worker.recognize(image);
      const actual=data.text.trim();
      const row={lang,expected,actual,title:clean(actual).includes(clean(title)),date:actual.replaceAll(" ","").includes("15/02/2027")};
      const crop=await page.locator("#ocr-test span").screenshot();
      const retry=(await digitsWorker.recognize(crop)).data.text.trim();
      // Disagreement requires human confirmation even if the second pass matches.
      const review=!row.date || !row.title || retry!==expected.slice(-10);
      report.push({...row,retry,review}); console.log(lang,row.title,row.date,retry,review?"REVIEW":"OK");
    } finally {await worker.terminate()}
  }
  await writeFile(resolve(cache,"results.json"),JSON.stringify(report,null,2));
  } finally {await digitsWorker.terminate()}
} finally {await browser.close()}

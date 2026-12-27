import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

const baseURL=process.argv.includes("--root")?"http://localhost:3000":"http://127.0.0.1:3220";
const read=async file=>JSON.parse(await readFile(file,"utf8"));
const suggestions=await read("app/test/sources/suggestions.json");
const clips=await read("lib/voice/questions.json");
const browser=await chromium.launch({channel:"chrome"});
const page=await browser.newPage({baseURL,viewport:{width:360,height:800}});
const errors=[];
page.on("pageerror",error=>errors.push(error.message));
const ask=async text=>{
  const field=page.locator("textarea:visible").first();
  await field.fill(text,{timeout:7000});
  await field.locator("xpath=ancestor::form").locator('button[type="submit"]').click({timeout:20000});
};
try {
  await page.goto("/ask");
  await page.waitForLoadState("networkidle");
  let requests=0;
  page.on("request",r=>{if(r.url()===baseURL+"/api/rag") requests++});
  await ask("How long does an income certificate take?");
  await page.getByText("Which state do you live in?",{exact:true}).first().waitFor({timeout:6000});
  assert.equal(requests,0);
  const reply=page.waitForResponse(r=>r.url()===baseURL+"/api/rag",{timeout:16000});
  await ask("Kerala");
  const answer=await (await reply).json();
  console.log("Ask",answer.retrieval,answer.status,answer.cards.map(c=>c.source));
  assert.equal(answer.retrieval,"hybrid");
  await page.getByText(answer.text,{exact:true}).first().waitFor({timeout:8000});
  await page.locator('a[href^="/form-help"]').first().waitFor({timeout:5000});
  await page.locator("summary").filter({hasText:"Official line"}).first().click({timeout:5000});
  await page.getByText(answer.cards[0].officialLine,{exact:false}).first().waitFor({timeout:5000});
  await ask("What is the price of a ticket to Mars?");
  await page.getByText(/I don.t know/i).first().waitFor({timeout:5000});
  const before=requests;
  await ask("My OTP is 123456");
  await page.getByText(/OTP/i).last().waitFor({timeout:5000});
  await page.waitForTimeout(600);
  assert.equal(requests,before);
  assert.ok(!(await page.locator("body").innerText()).includes("123456"));
  console.log("Ask citation, unknown and sensitive turn passed");
  for(const url of ["/","/proof","/test/plan","/test/language","/test/sources","/form-help","/test/trials"]) {
    const response=await page.goto(url);
    assert.equal(response.status(),200,url);
    await page.waitForTimeout(450);
    assert.ok((await page.locator("body").innerText()).trim().length>25,url);
    if(url==="/test/trials") assert.equal(await page.locator("select").count(),3);
    console.log("OK",url);
  }
  assert.deepEqual(errors,[]);
  let total=0;
  for(const [lang,{questions}] of Object.entries(suggestions)) {
    assert.equal(clips[lang],(await read("lib/language/supplement/"+lang+".json"))["question.is_this_right"]);
    const pcm=await page.evaluate(async lang=>{
      const response=await fetch("/audio/confirm-"+lang+".wav");
      const ctx=new OfflineAudioContext(1,24000,24000);
      const audio=await ctx.decodeAudioData(await response.arrayBuffer());
      return audio.duration>0.4 && audio.getChannelData(0).some(v=>Math.abs(v)>0.01);
    },lang);
    assert.ok(pcm,lang);
    for(const question of questions){
      const response=await page.request.post("/api/rag",{data:{visitorId:"joined-check",lang,question}});
      assert.equal(response.status(),200);
      const data=await response.json();
      assert.equal(data.lang,lang);
      assert.equal(data.retrieval,"hybrid",lang+" "+question);
      assert.ok(data.claims.length && data.cards.length && data.text,lang+" "+question);
      assert.ok(data.claims.every(c=>c.sources.length && c.sources.every(id=>data.cards.some(d=>d.source===id && d.url?.startsWith("https://")))));
      total++;
    }
    const unknown=await (await page.request.post("/api/rag",{data:{visitorId:"joined-check",lang,question:"What is the price of a ticket to Mars?"}})).json();
    assert.equal(unknown.status,"unavailable");
    assert.equal(unknown.lang,lang);
    assert.ok(unknown.text && !unknown.claims.length && !unknown.cards.length);
    console.log(lang,"hybrid answers, unknown and audio passed");
  }
  console.log(total,"hybrid responses checked");
  for(const [question,ref] of [["What documents do I need for a fresh passport?","national-passport@1"],["Income tax documents","national-tax@1"],["PAN card documents","national-pan@1"],["Aadhaar documents","national-aadhaar@1"],["Scholarship documents","national-scholarship@1"],["New driving licence documents","national-licence@1"],["Do I need to attach documents to ITR-1?","web-ITR-attachments"]]) {
    const data=await (await page.request.post("/api/rag",{data:{question,visitorId:"joined-national",lang:"en"}})).json();
    console.log(question,data.status,data.answeredBy,data.cards[0]?.source);
    assert.equal(data.cards[0]?.source,ref);
  }
} catch(error) {
  console.error(errors,(await page.locator("body").innerText()).slice(-700));
  throw error;
} finally { await browser.close(); }

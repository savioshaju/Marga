import {test,expect} from "@playwright/test";
import {answerQuestion} from "../lib/sources/rag";
import {POST} from "../app/api/rag/route";
import {languages,type Lang} from "../lib/language";
import {unknown,clarify} from "../lib/sources/messages";
import {vectorStore} from "../lib/sources/vectors.mjs";
import records from "../lib/sources/government.json";
import {localAnswer} from "../lib/sources/local";
import {localize,topicName} from "../lib/sources/localize";
import {mithiVoices} from "../lib/voice";
import {retrieveQuestion} from "../lib/sources/retrieve";

const original=globalThis.fetch;
const config={...process.env};
const ask=(question:string,lang?:Lang)=>answerQuestion({question,lang,visitorId:"test"});
const vector=()=>[1,...Array(767).fill(0)];
test.beforeEach(()=>{
  process.env.RAG_EMBEDDINGS="gemini";
  delete process.env.SAVIO_AI_URL;
  delete process.env.GEMINI_API;
  delete process.env.GEMINI_API_KEY;
  delete process.env.QDRANT_URL;
  delete process.env.QDRANT_API_KEY;
  delete process.env.QDRANT_WRITE_KEY;
});
test.afterEach(()=>{
  globalThis.fetch=original;
  for(const key of ["RAG_EMBEDDINGS","SAVIO_AI_URL","GEMINI_API","GEMINI_API_KEY","QDRANT_URL","QDRANT_API_KEY","QDRANT_WRITE_KEY"]) {
    if(config[key]===undefined) delete process.env[key];
    else process.env[key]=config[key];
  }
});

test("native unsupported questions return a spoken refusal without guessing a rule",async()=>{
  const questions:Record<Lang,string>={
    en:"What is the capital of France?",ml:"ഫ്രാൻസിന്റെ തലസ്ഥാനം ഏതാണ്?",
    hi:"फ्रांस की राजधानी क्या है?",ta:"பிரான்சின் தலைநகரம் எது?",
    te:"ఫ్రాన్స్ రాజధాని ఏది?",kn:"ಫ್ರಾನ್ಸ್ ರಾಜಧಾನಿ ಯಾವುದು?",
    bn:"ফ্রান্সের রাজধানী কী?",mr:"फ्रान्सची राजधानी कोणती आहे?",
    gu:"ફ્રાન્સની રાજધાની શું છે?",pa:"ਫਰਾਂਸ ਦੀ ਰਾਜਧਾਨੀ ਕੀ ਹੈ?",or:"ଫ୍ରାନ୍ସର ରାଜଧାନୀ କଣ?",
  };
  for(const lang of Object.keys(questions) as Lang[])
    expect(await ask(questions[lang]),lang).toMatchObject({lang,text:unknown[lang],status:"unavailable",claims:[],cards:[]});
});

test("all speech locales can read unknown, clarification, directory and district evidence",async()=>{
  for(const lang of Object.keys(languages) as Lang[]) {
    expect(mithiVoices(lang)).toHaveLength(2);
    expect(await ask("weather today",lang)).toMatchObject({status:"unavailable",lang,text:unknown[lang],cards:[],claims:[]});
    expect(await ask("fees?",lang)).toMatchObject({status:"clarify",lang,text:clarify[lang],cards:[],claims:[]});
    const entry=await ask(topicName("ration card list",lang)+" in Kerala",lang);
    expect(entry.answeredBy,lang).toBe("directory");
    expect(entry.text).toContain(lang==="en"?"ration card reports":topicName("ration card list",lang));
    expect(entry.claims[0].sources).toEqual([entry.cards[0].source]);
    const guide=await ask("Income certificate documents in Manipur",lang);
    expect(guide.text).toContain("Imphal West");
    expect(guide.lang).toBe(lang);
    if(lang!=="en") expect(guide.text).toMatch(/[^\x00-\x7f]/);
    expect(localize(guide,"en").text).toContain("identity");
  }
});

test("live evidence is localized only after a matching official page is verified",async()=>{
  const entry="https://hyderabad.telangana.gov.in/forms/";
  globalThis.fetch=async url=>new Response(String(url)===entry?"Form 17 – Application for INCOME CERTIFICATE":
    '<a href="'+entry+'">Forms</a>',{headers:{"Content-Type":"text/html"}});
  const answer=await ask("तेलंगाना में आय प्रमाण पत्र फॉर्म","hi");
  expect(answer.status).toBe("found");
  expect(answer.text).toContain("फॉर्म 17");
  for(const lang of Object.keys(languages) as Lang[]){
    const localized=localize(answer,lang);
    expect(localized.lang).toBe(lang);
    expect(localized.text).toContain("17");
    expect(localized.claims[0].sources).toEqual(["web-Hyderabad-apply"]);
  }
});

test("unknowns and other jurisdictions cannot borrow Kerala evidence",async()=>{
  for(const q of ["income certificate time in Mumbai","income certificate time in Bhopal",
    "income certificate processing in Zanzibar","income certificate documents in Gujarat and Kerala",
    "दिल्ली में आय प्रमाण पत्र कितने दिन में मिलेगा?", "மகாராஷ்டிராவில் வருமானச் சான்றிதழ் எத்தனை நாளில் கிடைக்கும்?",
    "income certificate eligibility criteria","what time does my bank open","passport renewal fee",
    "What is the penalty for late licence renewal?", "How much is a trade licence?", "income tax penalty",
    "How much does a fishing permit renewal cost?", "renewal fee for gym membership", "income certificate time in Pune"]){
    const answer=await localAnswer({question:q,lang:"en"});
    expect(answer,q).toMatchObject({status:"unavailable",cards:[],claims:[]});
    expect(answer.text,q).toContain(unknown.en);
  }
  const medical=await ask("Does someone who turns 40 need Form 1A to renew their licence?");
  expect(medical.status).toBe("confirm");
  expect(medical.cards).toHaveLength(2);
  expect((await ask("Kerala income certifcate procesing time and validity")).cards.map(c=>c.source))
    .toEqual(["gov-income-validity@1","gov-income-days@1"]);
  expect((await ask("How long can I use my income certificate in Kerala?")).cards[0].source).toBe("gov-income-validity@1");
  expect((await retrieveQuestion("licence fee",{place:"IN"})).cards).toHaveLength(0);
});

test("Gemini + Qdrant routing uses filters, masks identifiers and validates references",async()=>{
  process.env.GEMINI_API_KEY="fixture";
  process.env.QDRANT_URL="http://127.0.0.1:16333";
  const calls:{url:string,body:any}[]=[];
  globalThis.fetch=async(url,init)=>{
    const body=JSON.parse(String(init?.body));
    calls.push({url:String(url),body});
    if(String(url).includes("embedContent")) return Response.json({embedding:{values:vector()}});
    return Response.json({status:"ok",result:{points:[
      {score:1,payload:{ref:"gov-income-days@99",place:"IN-KL",service:"income_certificate"}},
      {score:1,payload:{ref:"gov-licence-fee@1",place:"IN-KL",service:"licence_renewal"}},
      {score:0.94,payload:{ref:"gov-income-validity@1",place:"IN-KL",service:"income_certificate",text:"invented"}},
    ]}});
  };
  const result=await ask("Kerala income certificate validity for 37 months?");
  expect(result.retrieval).toBe("hybrid");
  expect(result.cards[0].source).toBe("gov-income-validity@1");
  expect(result.text).not.toContain("invented");
  expect(calls).toHaveLength(3);
  expect(calls[2].url).toContain("flash-lite:generateContent");
  expect(calls[0].body.taskType).toBe("RETRIEVAL_QUERY");
  expect(JSON.stringify(calls[0])).not.toContain("37");
  expect(calls[1].body.filter.must).toEqual([{key:"service",match:{value:"income_certificate"}},{key:"place",match:{any:["IN","IN-KL"]}}]);
  await ask("Kerala income certificate validity for 1234 5678 9123");
  await ask("Kerala income certificate validity for person@example.org");
  await ask("unrelated text");
  expect(calls).toHaveLength(3);
  globalThis.fetch=async()=>{throw Error("offline")};
  expect(await ask("Kerala income certificate validity")).toMatchObject({retrieval:"degraded",status:"found"});
});

test("reject oversized, chunked and malformed requests",async()=>{
  for(const [value,status] of [["not json",400],["x".repeat(8193),413],[JSON.stringify({visitorId:"test",question:"x".repeat(513)}),400]] as const){
    const res=await POST(new Request("http://localhost/api/rag",{method:"POST",body:value}));
    expect(res.status).toBe(status);
  }
});

test("real isolated loopback Qdrant indexes and filters fixture embeddings",async()=>{
  test.skip(!process.env.TEST_LOCAL_QDRANT,"Requires isolated loopback Qdrant on port 16333");
  process.env.QDRANT_URL="http://127.0.0.1:16333";
  process.env.GEMINI_API_KEY="fixture";
  globalThis.fetch=async(url,init)=>{
    if(String(url).includes("embedContent")) return Response.json({embedding:{values:vector()}});
    if(!String(url).startsWith("http://127.0.0.1:16333/")) throw Error("Unexpected network");
    return original(url,init);
  };
  const store=vectorStore(records,true);
  expect((await store.index()).count).toBe(records.length);
  const scores=await store.search("licence","licence_renewal","IN",AbortSignal.timeout(3000));
  expect(scores.size).toBeGreaterThan(0);
  for(const id of scores.keys()) expect(records.find(r=>r.id===id)).toMatchObject({place:"IN",service:"licence_renewal"});
  expect(await ask("Kerala income certificate validity")).toMatchObject({status:"found",retrieval:"hybrid"});
});

test("auto routing indexes separate collections and recovers across all speech languages",async()=>{
  test.skip(!process.env.TEST_LOCAL_QDRANT,"Uses isolated Qdrant on port 16333");
  test.setTimeout(90000);
  process.env.QDRANT_URL="http://127.0.0.1:16333";
  delete process.env.RAG_EMBEDDINGS;
  process.env.GEMINI_API="fixture";
  let fail=false;
  let calls=0;
  globalThis.fetch=async(url,init)=>{
    if(String(url).startsWith("http://127.0.0.1:16333/")) return original(url,init);
    if(!String(url).startsWith("https://generativelanguage.googleapis.com/")) throw Error("Unexpected URL");
    calls++;
    if(fail) return new Response(null,{status:429});
    if(String(url).endsWith(":embedContent")) return Response.json({embedding:{values:vector()}});
    const body=JSON.parse(String(init?.body));
    const text=JSON.parse(body.contents[0].parts[0].text).statements.join(" ");
    return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text}]}}]});
  };
  const cloud=vectorStore(records,true);
  const e5=vectorStore(records,true,null,"e5");
  expect(cloud.collection).not.toBe(e5.collection);
  await cloud.index();
  await e5.index();
  for(const lang of Object.keys(languages) as Lang[]) {
    const question="Kerala income certificate processing time";
    fail=false;
    const answer=await ask(question,lang);
    expect(answer).toMatchObject({lang,status:"found",retrieval:"hybrid",vectorBackend:"qdrant",
      embeddingModel:"gemini",answeredBy:"flash_lite"});
    fail=true;
    const backup=await ask(question,lang);
    expect(backup).toMatchObject({lang,embeddingModel:"e5",vectorBackend:"qdrant",answeredBy:"template"});
    expect(backup.claims).toEqual(answer.claims);
    delete process.env.GEMINI_API;
    const before=calls;
    expect(await ask(question,lang)).toMatchObject({lang,embeddingModel:"e5",vectorBackend:"qdrant"});
    expect(calls).toBe(before);
    process.env.GEMINI_API="fixture";
  }
});

test("live certificate rows replace stale values and failures give an honest next step",async()=>{
  const question="Latest income certificate processing time in Kerala";
  const row="<tr><td>9</td><td>Income Certificate</td><td>8 Working days</td></tr>";
  let page=row;
  globalThis.fetch=async url=>{
    if(!String(url).startsWith("https://edistrict.kerala.gov.in/")) throw Error("unexpected");
    return new Response(page,{headers:{"Content-Type":"text/html"}});
  };
  for(const lang of Object.keys(languages) as Lang[]){
    const answer=await ask(question,lang);
    expect(answer).toMatchObject({lang,answeredBy:"government",status:"found"});
    expect(answer.text).toContain("8");
    expect(answer.cards[0].officialLine).toContain("8 Working days");
  }
  page=row+row.replace("8 Working","9 Working");
  const result=await ask(question);
  expect(result).toMatchObject({status:"unavailable",claims:[],cards:[]});
  expect(result.text).toContain("I don’t know");
  expect(result.text).toContain("issuing office");
  expect((await ask("Latest income certificate processing time")).status).toBe("clarify");
});

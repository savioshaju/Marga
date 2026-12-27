import {test, expect} from "@playwright/test";
import {POST} from "../app/api/rag/route";

const original = globalThis.fetch;
const config={...process.env};
test.beforeEach(()=>{
  delete process.env.GEMINI_API_KEY;
  delete process.env.QDRANT_URL;
  process.env.RAG_EMBEDDINGS="gemini"; // No URL, so these unit tests skip vector retrieval.
  process.env.SAVIO_AI_URL = "http://localhost/api/ai";
});
test.afterEach(() => {
  globalThis.fetch = original;
  for(const name of ["SAVIO_AI_URL","GEMINI_API_KEY","QDRANT_URL","RAG_EMBEDDINGS"]) {
    if(config[name]===undefined) delete process.env[name];
    else process.env[name]=config[name];
  }
});

function ask(question: string, lang = "en") {
  return POST(new Request("http://localhost/api/rag", {method:"POST",
    body: JSON.stringify({question, lang, visitorId:"test", rules:["untrusted"]})}));
}

test("only verified localized claims reach Savio", async () => {
  let body = "";
  globalThis.fetch = async (_, init) => {
    body = String(init?.body);
    const text = JSON.parse(body).rules.map((r:string) => JSON.parse(r).text).join(" ");
    return Response.json({answeredBy:"flash_lite", text});
  };
  const data = await (await ask("Kerala income certificate time","ml")).json();
  expect(data.answeredBy).toBe("flash_lite");
  expect(data.text).toMatch(/[\u0d00-\u0d7f]/);
  expect(data.claims[0].sources).toContain(data.cards[0].source);
  expect(body).not.toMatch(/untrusted|income certificate time/);
  expect(JSON.parse(body).disabledModels).toEqual(["gemma","groq","sarvam"]);
});

test("invalid and uncertain requests never call AI", async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw Error(); };
  expect((await ask("question","constructor")).status).toBe(400);
  expect((await (await ask("Kerala license renewal fee")).json()).status).toBe("confirm");
  expect((await (await ask("weather")).json()).answeredBy).toBe("template");
  expect(calls).toBe(0);
});

test("reject altered cached facts, throttling and network failures", async () => {
  for (const response of [Response.json({answeredBy:"saved",text:"60 days"}), new Response(null,{status:429}), null]) {
    globalThis.fetch = async () => {
      if (!response) throw Error("offline");
      return response;
    };
    const data = await (await ask("Kerala income certificate time")).json();
    expect(data.answeredBy).toBe("template");
    expect(data.text).toContain("6 working days");
  }
});

test("web fallback ignores outside links, snippets and unrelated pages",async()=>{
  const requests:string[]=[];
  globalThis.fetch=async (url,options)=>{
    requests.push(String(url));
    if(options?.redirect!=="error") throw Error();
    return new Response('<a href="https://example.org/">Form 17 – Application for INCOME CERTIFICATE</a>',{headers:{"Content-Type":"text/html"}});
  };
  const data=await (await ask("Income certificate form in Telangana")).json();
  expect(data.status).toBe("unavailable");
  expect(data.cards).toEqual([]);
  expect(requests).toEqual(["https://hyderabad.telangana.gov.in/?s=income+certificate"]);
});

test("Flash-Lite uses only approved text, preserves citations and never switches E5",async()=>{
  process.env.GEMINI_API_KEY="fixture";
  process.env.RAG_EMBEDDINGS="local";
  const calls:{url:string,body:string,header:string|null}[]=[];
  globalThis.fetch=async(url,init)=>{
    const body=String(init?.body);
    calls.push({url:String(url),body,header:new Headers(init?.headers).get("x-goog-api-key")});
    const input=JSON.parse(JSON.parse(body).contents[0].parts[0].text);
    const text=input.statements.join(" ");
    return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text}]}}]});
  };
  for(const lang of ["en","hi","ml","ta","te","kn","bn","mr","gu","pa","or"]) {
    const result=await (await ask("Kerala income certificate time",lang)).json();
    expect(result).toMatchObject({lang,answeredBy:"flash_lite",retrieval:"hybrid",vectorBackend:"memory"});
    expect(result.claims[0].sources).toContain(result.cards[0].source);
    expect(result.text).toBe(result.claims[0].text);
  }
  expect((await (await ask("Passport documents")).json()).answeredBy).toBe("flash_lite");
  expect(calls).toHaveLength(12);
  for(const call of calls){
    expect(call.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
    expect(call.header).toBe("fixture");
    expect(call.body).not.toMatch(/visitorId|untrusted|Kerala income certificate time|fixture/);
  }
});

test("direct generation rejects altered facts, blocked output, malformed JSON, throttling and timeouts",async()=>{
  process.env.GEMINI_API_KEY="fixture";
  for(const response of [
    Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:"60 days"}]}}]}),
    Response.json({candidates:[{finishReason:"SAFETY"}]}),new Response("{"),new Response(null,{status:429}),null
  ]){
    globalThis.fetch=async()=>{
      if(!response) throw new DOMException("timeout","TimeoutError");
      return response;
    };
    const result=await (await ask("Kerala income certificate time")).json();
    expect(result.answeredBy).toBe("template");
    expect(result.text).toContain("6 working days");
    expect(result.cards[0].source).toBe("gov-income-days@1");
  }
});

test("no Gemini requests for sensitive, unknown, clarification or conflicting turns",async()=>{
  process.env.GEMINI_API_KEY="fixture";
  let calls=0;
  globalThis.fetch=async()=>{calls++;throw Error("unexpected")};
  for(const question of ["weather","Kerala license renewal fee","How long does an income certificate take?",
    "Kerala income certificate time for person@example.org","my OTP is 123456"]) await ask(question);
  expect(calls).toBe(0);
});

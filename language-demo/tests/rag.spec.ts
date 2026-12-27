import {test, expect} from "@playwright/test";
import {POST} from "../app/api/rag/route";

const original = globalThis.fetch;
const endpoint = process.env.SAVIO_AI_URL;
test.beforeEach(() => { process.env.SAVIO_AI_URL = "http://localhost/api/ai"; });
test.afterEach(() => {
  globalThis.fetch = original;
  if (endpoint === undefined) delete process.env.SAVIO_AI_URL;
  else process.env.SAVIO_AI_URL = endpoint;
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

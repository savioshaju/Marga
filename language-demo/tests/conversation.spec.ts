import { test, expect } from "@playwright/test";
import { resolveLanguage } from "../lib/language/detect";
import { planTransliteration } from "../lib/language/transliterate";
import type { Lang } from "../lib/language";

const examples: [Lang,string,string,string,string][] = [
  ["ml","Enikku sahayam venam","എനിക്ക് സഹായം വേണം","evide?","എവിടെ?"],
  ["hi","Mujhe madad chahiye","मुझे मदद चाहिए","kab?","कब?"],
  ["ta","Enakku help venum","எனக்கு help வேணும்","enga?","எங்க?"],
  ["te","Naaku help kavali","నాకు help కావాలి","ela?","ఎలా?"],
  ["kn","Nanage help beku","ನನಗೆ help ಬೇಕು","elli?","ಎಲ್ಲಿ?"],
  ["bn","Amar sahajjo dorkar","আমার সাহায্য দরকার","kobe?","কবে?"],
  ["mr","Mala madat pahije","मला मदत पाहिजे","kay?","काय?"],
  ["gu","Mane madad joie","મને મદદ જોઈએ","kem?","કેમ?"],
  ["pa","Mainu madad chahidi hai","ਮੈਨੂੰ ਮਦਦ ਚਾਹੀਦੀ ਹੈ","kithe?","ਕਿੱਥੇ?"],
  ["or","Mate sahajya darkar","ମତେ ସାହାଯ୍ୟ ଦରକାର","kebe?","କେବେ?"],
];

test("context resolves short prompts and yields to switches and corrections", () => {
  for (const [i, [lang, first, , short]] of examples.entries()) {
    const accepted = resolveLanguage(first, null).lang;
    expect(accepted, first).toBe(lang);
    for (const question of [short, "Form 2?", "Fees?"]) {
      expect(resolveLanguage(question,null).lang, question).toBeNull();
      expect(resolveLanguage(question,accepted)).toMatchObject({lang,source:"context"});
    }
    const [next, roman, native] = examples[(i+1) % examples.length];
    for (const line of [roman, native]) {
      expect(resolveLanguage(line,accepted), line).toMatchObject({lang:next,source:"detected"});
    }
    expect(resolveLanguage("How do I apply?",accepted).lang).toBe("en");
    expect(resolveLanguage(roman,accepted,lang)).toMatchObject({lang, source:"manual"});
    for (const s of ["", "123", "https://gov.in", "KL-07-AB-1234", "xxyzz", "தமிழ் বাংলা"]) {
      expect(resolveLanguage(s,accepted).lang,s).toBeNull();
    }
  }
  expect(resolveLanguage("नमस्ते","ml").lang).toBeNull();
  expect(resolveLanguage("नमस्ते","mr").lang).toBe("mr");
  expect(resolveLanguage("kab?", "ml").lang).toBeNull();
  expect(resolveLanguage("enakku help venam", "ta").lang).toBe("ta");
  expect(resolveLanguage("help venam", "ta").lang).toBe("ta");
  expect(resolveLanguage("help venam", "ml").lang).toBe("ml");
});

test("protects English, identifiers, links, native text and formatting", () => {
  const suffix = " licence renew, OTP 1234, KL-07-AB-1234, Form 1A ₹500\n  https://gov.in/x?foo=9 user+1@mail.in  ഇന്ന്!";
  const plan = planTransliteration("Enikku"+suffix,"ml")!;
  expect(plan.words).toEqual([]);
  expect(plan.render([])).toBe("എനിക്ക്"+suffix);
  expect(planTransliteration("मुझे मदद चाहिए","hi")).toBeNull();
  expect(planTransliteration("I need help","en")).toBeNull();
  const repeated = planTransliteration("madad, Madad!","hi")!;
  expect(repeated.words).toEqual(["madad"]);
  expect(repeated.render(["मदद"])).toBe("मदद, मदद!");
});

test("Chrome converts all ten conversations and resets context", async ({page})=>{
  test.setTimeout(90000);
  const external:string[] = [];
  await page.context().route("**/*",route=>{
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    external.push(url.host);
    return route.abort();
  });
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  const input = page.locator("#passage");
  const preview = page.locator("#preview");
  for (const [lang,first,expected,short,translated] of examples) {
    await input.fill(first);
    await expect(input).toHaveAttribute("lang",lang);
    await expect(preview).toHaveValue(expected,{timeout:20000});
    await expect(input).toHaveValue(first);
    await page.locator("#next-message").click();
    await input.fill(short);
    await expect(page.locator("#language-result")).toContainText("Using previous language");
    await expect(preview).toHaveValue(translated);
    await page.locator("#next-message").click();
  }
  await page.locator("#new-conversation").click();
  await input.fill("Fees?");
  await expect(input).toHaveAttribute("lang","und");
  await page.locator("#input-language").selectOption("hi");
  await page.locator("#next-message").click();
  await expect(page.locator("#input-language")).toHaveValue("auto");
  await input.fill("kab?");
  await expect(preview).toHaveValue("कब?");
  await page.setViewportSize({width:320,height:700});
  await page.locator(".toolbar .picker select").first().selectOption("150");
  for (const [lang] of examples) {
    await page.locator(".language select").selectOption(lang);
    await expect(preview).toHaveValue("कब?");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),lang).toBe(320);
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  await input.fill("kab?");
  await expect(input).toHaveAttribute("lang","und");
  expect(external).toEqual([]);
});

test("Mithi receives the corrected preview and the right language", async ({page})=>{
  test.setTimeout(60000);
  await page.addInitScript(()=>{
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(data,options?:StructuredSerializeOptions | Transferable[]) {
      if (data.type==="synth") Reflect.set(window,"lastSpeech",{lang:data.lang,text:data.text});
      return Reflect.apply(post,this,[data,options]);
    };
  });
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  const input = page.locator("#passage");
  await input.fill("Enikku sahayam venam");
  await expect(page.locator("#preview")).toHaveValue("എനിക്ക് സഹായം വേണം",{timeout:20000});
  await page.locator("#preview").fill("എനിക്ക് സഹായം വേണോ?");
  await page.locator(".primary").click();
  await expect(page.locator(".wave.playing")).toBeVisible({timeout:30000});
  expect(await page.evaluate(()=>Reflect.get(window,"lastSpeech"))).toEqual({lang:"ml",text:"എനിക്ക് സഹായം വേണോ?"});
  await expect(input).toHaveValue("Enikku sahayam venam");
  await input.fill("evide?");
  await expect(page.locator("#preview")).toHaveValue("എവിടെ?");
  await input.fill("Mujhe licence renew karna hai");
  await expect(page.locator("#preview")).toHaveValue("मुझे licence renew करना है");
  await page.locator(".primary").click();
  await expect(page.locator(".wave.playing")).toBeVisible({timeout:20000});
  expect(await page.evaluate(()=>Reflect.get(window,"lastSpeech"))).toEqual({lang:"hi",text:"मुझे licence renew करना है"});
});

test("worker failure, retry and replacement never use stale output", async ({page})=>{
  await page.route("**/transliterate.mjs",route=>route.abort());
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  const input = page.locator("#passage");
  await input.fill("Mujhe madad chahiye");
  await expect(page.locator(".preview [role=alert]")).toBeVisible();
  await expect(page.locator(".primary")).toBeDisabled();
  await page.unroute("**/transliterate.mjs");
  await page.locator(".preview button").click();
  await expect(page.locator("#preview")).toHaveValue("मुझे मदद चाहिए",{timeout:15000});
  await input.fill("Enikku sahayam venam");
  await input.fill("Enakku help venum");
  await expect(page.locator("#preview")).toHaveValue("எனக்கு help வேணும்");
  await input.fill("Please read this in English");
  await expect(page.locator("#preview")).toHaveCount(0);
});

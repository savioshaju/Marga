import { expect, test } from "@playwright/test";
import type { Lang } from "../lib/language";
import { resolveLanguage } from "../lib/language/detect";
import { planTransliteration } from "../lib/language/transliterate";
import cases from "./chat-spellings.json";

test("variant detection, script distinctions and mixed text", () => {
  const examples = [
    ["ml", "Eniku help venaam", "എനിക്ക് help വേണം"],
    ["hi", "mjhe help chaiye", "मुझे help चाहिए"],
    ["hi", "mjhe licence renew krna hai", "मुझे licence renew करना है"],
    ["hi", "Mujheee OTP 1031 chahiye", "मुझे OTP 1031 चाहिए"],
    ["ml", "Enikkk scholarship venaam", "എനിക്ക് scholarship വേണം"],
  ] as const;
  for (const [lang,input,answer] of examples) {
    expect(resolveLanguage(input,null).lang,input).toBe(lang);
    expect(planTransliteration(input,lang)?.render([]),input).toBe(answer);
  }
  expect(planTransliteration("venum venam","ta")?.render([])).toBe("வேணும் வேணாம்");
  expect(planTransliteration("main main road","hi")?.render([])).toBe("मैं main road");
  expect(planTransliteration("OTP 1031, KL-07-AB-1234 https://gov.in","ml")).toBeNull();
});

test("score hand-written chat spellings with all ten local dictionaries", async ({page})=>{
  test.setTimeout(120000);
  const downloads:string[] = [];
  page.on("request", r=>{
    if (r.url().includes("/dictionaries/")) downloads.push(new URL(r.url()).pathname);
  });
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  expect(downloads).toEqual([]);
  const worker = await page.evaluateHandle(()=>new Worker("/transliterate.mjs",{type:"module"}));
  let hits=0,total=0;
  for (const [lang,samples] of Object.entries(cases)) {
    const plan = planTransliteration(Object.keys(samples).join(" "),lang as Lang)!;
    // Include a model input even when all the examples use local mappings.
    const response = await worker.evaluate((w,{lang,words})=>new Promise<{
      dictionaryLoaded:boolean; output:string[]; candidates:{text:string}[][];
    }>((resolve,reject)=>{
      w.onerror=e=>reject(Error(e.message));
      w.onmessage=({data})=>data.error ? reject(Error(data.error)) : resolve(data);
      w.postMessage({id:lang,lang,words:[...words,"bharat"],inspect:true});
    }),{lang,words:plan.words});
    expect(response.dictionaryLoaded,lang).toBe(true);
    expect(downloads.at(-1)).toBe("/dictionaries/"+lang+".json.gz");
    expect(response.candidates.at(-1)!.length).toBeGreaterThan(1);
    for (const [i,choices] of response.candidates.entries()) {
      expect(choices.length).toBeLessThanOrEqual(5);
      expect(choices.map(c=>c.text)).toContain(response.output[i]);
    }
    const actual = plan.render(response.output).split(" ");
    const expected = Object.values(samples);
    const count = expected.filter((word,i)=>word.normalize()===actual[i]?.normalize()).length;
    console.log(lang,count+"/"+expected.length,"exact");
    expect(count/expected.length).toBeGreaterThanOrEqual(0.75);
    hits+=count;
    total+=expected.length;
  }
  await worker.evaluate(w=>w.terminate());
  console.log("Chat words",hits+"/"+total);
  expect(downloads).toHaveLength(10);
});

test("missing dictionary leaves neural conversion usable", async ({page})=>{
  await page.route("**/dictionaries/**",route=>route.abort());
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  await page.locator("#passage").fill("Mujhe madad chahiye");
  await expect(page.locator("#preview")).toHaveValue("मुझे मदद चाहिए",{timeout:15000});
});

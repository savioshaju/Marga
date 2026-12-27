import {test,expect} from "@playwright/test";
import {directoryAnswer,states} from "../lib/sources/directory";
import records from "../lib/sources/services.json";

test("every approved service is reachable and cites a government page",()=>{
  expect(states).toHaveLength(28);
  expect(records.length).toBeGreaterThanOrEqual(150);
  expect(new Set(records.map(r=>r.id)).size).toBe(records.length);
  for(const r of records){
    const answer=directoryAnswer(r.topic+" in "+r.state);
    expect.soft(answer?.text,r.topic+" "+r.state).toBe(r.answer);
    for(const link of [r.url,r.target]) if(link){
      const url=new URL(link);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toMatch(/\.(gov|nic)\.in$/);
    }
  }
});
test("no misleading substitutions",()=>{
  for(const q of ["income certificate fee in Bhopal","Gujarat and Kerala ration card list",
    "birth certificate in Mumbai Kerala","caste certificate validity in Karnataka",
    "passport renewal documents in West Bengal","new ration card in Surat Gujarat"]){
    expect(directoryAnswer(q)).toBeUndefined();
  }
});
test("browse all states on the sources page",async({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize({width:360,height:820});
  await page.goto("/test/sources");
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  for(const state of states){
    const record=records.filter(r=>r.state===state).at(-1)!;
    await page.locator("details summary").click();
    await page.selectOption("#service-state",state);
    await page.locator("details button").last().click();
    await expect(page.locator("#answer-provider")).toContainText("Local knowledge base");
    await expect(page.locator("#spoken-answer")).toContainText(record.answer);
    await expect(page.locator("article footer a")).toHaveAttribute("href",record.url);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),state).toBe(360);
  }
});

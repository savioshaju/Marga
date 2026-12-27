import {test,expect} from "@playwright/test";

test("source labels, repeat queries and coverage limits",async({page})=>{
  await page.goto("/test/sources");
  const ask=async(question:string)=>{
    await page.fill("#question",question);
    const pending=page.waitForResponse(r=>r.url().endsWith("/api/rag"));
    await page.locator(".primary").click();
    const result=await (await pending).json();
    const label=page.locator("#answer-provider");
    await expect(label).toBeVisible();
    console.log(question,result.answeredBy,await label.innerText());
    return label;
  };
  for(const q of ["Kerala income certificate validity","Kerala income certificate validity"]){
    await expect(await ask(q)).toHaveText(/Gemini|Cache|Fallback/);
    await expect(page.locator("article")).toHaveCount(1);
  }
  await expect(await ask("license renewal fee")).toContainText("Fallback");
  for(const state of ["Telengana","Telangana","Gujarat","ગુજરાત","తెలంగాణ"]){
    await expect(await ask("income certificate validity in "+state)).toHaveText("No verified answer");
    await expect(page.locator("article")).toHaveCount(0);
  }
});

test("live district sources and missing evidence", async({page})=>{
  test.skip(!process.env.LIVE_GOV_TEST,"Requires the live government portals");
  test.setTimeout(65000);
  await page.goto("/test/sources");
  for(const [q,url] of [
    ["Income certificate form in Telangana","https://hyderabad.telangana.gov.in/forms/"],
    ["Where to apply for income certificate in Gujarat","https://ahmedabad.nic.in/service/income-certificate/"],
    ["Income certificate time in Gujarat","https://ahmedabad.gujarat.gov.in/salary-certificate"],
    ["Income certificate time in Telangana",""],
  ]){
    await page.fill("#question",q);
    await page.locator(".primary").click();
    const provider=page.locator("#answer-provider");
    await expect(provider).toContainText(url?"Government web":"No verified answer",{timeout:15000});
    if(url){
      await expect(page.locator("article a")).toHaveAttribute("href",url);
      await expect(page.locator("blockquote")).not.toBeEmpty();
    } else {
      await expect(page.locator("section")).toContainText("I don’t know");
      await expect(page.locator("article")).toHaveCount(0);
    }
  }
});

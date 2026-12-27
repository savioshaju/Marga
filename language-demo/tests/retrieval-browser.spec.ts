import {test,expect} from "@playwright/test";
test("search, follow up, switch service, warn and clear context on mobile",async({page})=>{
  await page.setViewportSize({width:360,height:820});
  await page.goto("/test/language");
  await page.locator('a[href="/test/sources"]').click();
  const input=page.locator("#question"), search=page.locator(".primary");
  const ask=async(q:string)=>{await input.fill(q);await search.click()};
  await ask("Enikku income certificate kittan ethra divasam edukkum?");
  await expect(page.locator("#spoken-answer")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);
  await ask("Kerala");
  await expect(page.locator("blockquote")).toContainText("6 Working days");
  await expect(page.locator("article a")).toHaveAttribute("href",/^https:\/\/edistrict.kerala.gov.in/);
  await ask("Validity?");
  await expect(page.locator("blockquote")).toContainText("1 Year");
  await ask("Licence renew karne ka kharcha kitna hai?");
  await expect(page.locator("article")).toHaveAttribute("data-source","gov-licence-fee@1");
  await expect(page.locator("section")).toContainText("Confirm with the office");
  await ask("ഫോം 1എ ഏത് പ്രായത്തിൽ വേണം?");
  await expect(page.locator("article")).toHaveCount(2);
  for(const lang of ["en","ml","hi","ta","te","kn","mr","bn","gu","pa","or"]) {
    await page.locator("header select").selectOption(lang);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),lang).toBe(360);
  }
  await page.locator("form .reset").click();
  await ask("fees?");
  await expect(page.locator("article")).toHaveCount(0);
});

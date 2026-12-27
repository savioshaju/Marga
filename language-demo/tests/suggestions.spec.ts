import {test,expect} from "@playwright/test";
import suggestions from "../app/test/sources/suggestions.json";
import {retrieveQuestion} from "../lib/sources/retrieve";
import {generateAnswer} from "../lib/sources/answer";
import {languages,type Lang} from "../lib/language";

test("suggestions follow every interface language and have local evidence",async({page})=>{
  await page.setViewportSize({width:360,height:820});
  await page.goto("/test/sources");
  await expect(page.locator("html")).toHaveAttribute("style",/font-size/);
  for(const lang of Object.keys(languages) as Lang[]){
    await page.selectOption("header select",lang);
    const {title,browse,questions}=suggestions[lang];
    await expect(page.locator("h2")).toHaveText(title);
    await expect(page.locator("details summary")).toHaveText(browse);
    await expect(page.locator("main > div[lang] button")).toHaveCount(3);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),lang).toBe(360);
    for(const question of questions){
      await expect(page.getByRole("button",{name:question,exact:true})).toBeVisible();
      const result=await retrieveQuestion(question);
      expect.soft(result.lang,question).toBe(lang);
      expect.soft(generateAnswer(result,lang).claims.length,question).toBeGreaterThan(0);
    }
  }
});

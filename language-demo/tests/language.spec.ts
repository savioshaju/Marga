import { test, expect } from "@playwright/test";

test("switches samples, preserves drafts and stores only preferences", async ({ page }) => {
  await page.goto("/test/language");
  const language = page.locator(".language select");
  const text = page.locator("textarea");
  await expect(page.locator("html")).toHaveAttribute("style", /font-size/);
  await language.selectOption("ml");
  await expect(text).toHaveValue(/ഫെബ്രുവരി/);
  await page.locator(".picker select").first().selectOption("150");
  await text.fill("A private draft");
  await language.selectOption("hi");
  await expect(text).toHaveValue("A private draft");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi-IN");
  await expect(text).toHaveValue(/फ़रवरी/);
  await expect(page.locator("html")).toHaveCSS("font-size", "24px");
  for (const lang of ["ml","hi","en","ta","te","kn","bn","mr","gu","pa","or"]) {
    await language.selectOption(lang);
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:800});
      expect(await page.evaluate(() => document.documentElement.scrollWidth), lang).toBe(width);
    }
  }
});

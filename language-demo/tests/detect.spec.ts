import { expect, test } from "@playwright/test";
import { findLanguage } from "../lib/language/detect";

test("distinguishes Romanized and native-script input without using the page language", () => {
  const examples = {
    ml: "Enikku licence renew cheyyanam", hi: "Mujhe licence renew karna hai",
    ta: "Enakku help venum", te: "Naaku help kavali", kn: "Nanage help beku",
    bn: "Amar sahajjo dorkar", mr: "Mala madat pahije", gu: "Mane madad joie",
    pa: "Mainu madad chahidi hai", or: "Mate sahajya darkar", en: "I want to renew my licence",
  };
  for (const [lang, text] of Object.entries(examples)) {
    expect(findLanguage(text), text).toEqual({lang, englishLetters:lang !== "en", sure:"high"});
  }
  expect(findLanguage("मला मदत पाहिजे")).toEqual({lang:"mr", englishLetters:false, sure:"high"});
  expect(findLanguage("मुझे मदद चाहिए")).toEqual({lang:"hi", englishLetters:false, sure:"high"});
  expect(findLanguage("എന്റെ income certificate expire ആയി")).toEqual({lang:"ml", englishLetters:false, sure:"high"});
  for (const text of ["", "12345", "Form 2", "Licence renewal", "https://gov.in", "नमस्ते", "தமிழ் বাংলা"]) {
    expect(findLanguage(text).sure, text).toBe("low");
  }
});

test("auto detection, correction and uncertainty keep the interface and draft separate", async ({page}) => {
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style", /font-size/);
  const field = page.locator("#passage");
  const feedback = page.locator("#language-result");
  const choice = page.locator("#input-language");
  const prompt = "Enikku licence renew cheyyanam";
  await field.fill(prompt);
  await expect(feedback).toContainText("Manglish");
  await expect(field).toHaveAttribute("lang", "ml");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-IN");
  await choice.selectOption("hi");
  await expect(field).toHaveAttribute("lang", "hi");
  await expect(field).toHaveValue(prompt);
  await choice.selectOption("auto");
  await expect(field).toHaveAttribute("lang", "ml");
  await field.fill("Form 2");
  await page.locator(".primary").click();
  await expect(choice).toBeFocused();
  await expect(feedback).toContainText("Choose the language");
  await field.fill("Mujhe licence renew karna hai");
  await expect(feedback).toContainText("Hinglish");
  await expect(field).toHaveAttribute("lang", "hi");
});

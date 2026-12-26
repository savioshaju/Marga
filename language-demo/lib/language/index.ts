import en from "../../languages/en.json";
import ml from "../../languages/ml.json";
import hi from "../../languages/hi.json";
import ta from "../../languages/ta.json";
import te from "../../languages/te.json";
import kn from "../../languages/kn.json";
import bn from "../../languages/bn.json";
import mr from "../../languages/mr.json";
import gu from "../../languages/gu.json";
import pa from "../../languages/pa.json";
import or from "../../languages/or.json";
export { findLanguage, type LanguageFound } from "./detect";

export const languages = { en, ml, hi, ta, te, kn, bn, mr, gu, pa, or };
export type Lang = keyof typeof languages;
export type TextKey = keyof typeof en.texts;
export const locales = { en: "en-IN", ml: "ml-IN", hi: "hi-IN",
  ta: "ta-IN", te: "te-IN", kn: "kn-IN", bn: "bn-IN", mr: "mr-IN", gu: "gu-IN", pa: "pa-IN", or: "or-IN" } as const;

export function isLang(value: string | null): value is Lang {
  return value !== null && Object.hasOwn(languages, value);
}

export function getText(key: TextKey, lang: Lang, values: Record<string, string | number> = {}) {
  const texts: Partial<Record<TextKey, string>> = languages[lang].texts;
  const template = texts[key] || en.texts[key];
  return template.replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : token
  );
}

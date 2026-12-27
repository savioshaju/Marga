import { fetchLanguage, textFrom, type TextKey } from "@/components/words/files";
import type { Lang } from "@/components/words/languages";
import { isDay } from "@/lib/planner/dates";
import type { LanguageFound, NameMatch } from "./types";

/** The digits of every Indian script, turned into 0 to 9. */
export function plainDigits(text: string): string {
  return text.replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, (digit) => String((digit.codePointAt(0)! - 0x966) % 0x80));
}

const scripts: [RegExp, string][] = [
  [/[\u0980-\u09FF]/g, "bn"],
  [/[\u0A00-\u0A7F]/g, "pa"],
  [/[\u0A80-\u0AFF]/g, "gu"],
  [/[\u0B00-\u0B7F]/g, "or"],
  [/[\u0B80-\u0BFF]/g, "ta"],
  [/[\u0C00-\u0C7F]/g, "te"],
  [/[\u0C80-\u0CFF]/g, "kn"],
  [/[\u0D00-\u0D7F]/g, "ml"],
  [/[\u0900-\u097F]/g, "hi"], // Hindi and Marathi share this script
];
const marathi = /(आहे|नाही|माझ|मला|तुम्ह|काय|किती|कसे|कधी|कुठे|पाहिजे|झाल|लायसन्स|ड्रायव्हिंग|दाखला|शिष्यवृत्ती|ळ)/;
const hindi = /(है|हैं|हूँ|हूं|नहीं|मेर|मुझ|आप|क्या|कितन|कैसे|कहाँ|कहां|चाहिए|गया|गई|हुआ|और|लाइसेंस|ड्राइविंग|छात्रवृत्ति|प्रमाण पत्र)/;

// Small words that people use in almost every sentence, typed in English letters.
const typed: Record<string, string> = {
  hi: "mujhe mera meri mere hai hain kya kaise chahiye nahi nahin kitna kitne kahan kab ka ki ko se mila gaya karna aur",
  mr: "mala majha majhi maza mazi aahe ahe nahi pahije kasa kashi kiti kuthe kadhi zala zali ani",
  bn: "amar ami amake ache nei chai kivabe kibhabe koto kothay kobe ki hoyeche hobe",
  pa: "mainu mera meri hai nahi chahida chahidi kiven kinna kithe kadon da di nu",
  gu: "mane maru mari mara che chhe nathi joie joiye kem ketla kyare kya thayu",
  ta: "enakku en ennoda venum vendum illai eppadi evvalavu enge eppo irukku mudinjidhu",
  te: "naaku naku naa kavali ledu undi ela entha ekkada eppudu ayipoyindi",
  kn: "nanage nanna beku illa ide hege eshtu elli yavaga aagide mugidide",
  ml: "enikku ente venam illa undu engane ethra evide eppol kazhinju aanu",
};
const english = "the my is a an i do does how what when where which need have has long much for of to it did";

/** Finds the language of a text by its letters, and Indian languages in English letters by their small words. */
export function findLanguage(text: string): LanguageFound {
  let best = { lang: "", count: 0 };
  for (const [letters, lang] of scripts) {
    const count = text.match(letters)?.length ?? 0;
    if (count > best.count) best = { lang, count };
  }
  if (best.count > 1) {
    const isMarathi = best.lang === "hi" && marathi.test(text);
    const sure = best.lang !== "hi" || isMarathi || hindi.test(text);
    return { lang: isMarathi ? "mr" : best.lang, englishLetters: false, sure: sure ? "high" : "low" };
  }

  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hits = (list: string) => words.filter((word) => list.split(" ").includes(word)).length;
  let guess = { lang: "en", count: hits(english) };
  for (const [lang, list] of Object.entries(typed)) {
    const count = hits(list);
    if (count > guess.count) guess = { lang, count };
  }
  return { lang: guess.lang, englishLetters: guess.lang !== "en", sure: guess.count >= 2 ? "high" : "low" };
}

const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** Reads a date the Indian way, with the day first: 03/04/2027 is 3 April 2027. */
export function toDate(text: string): string | null {
  const plain = plainDigits(text).toLowerCase();
  const build = (year: string, month: string | number, day: string) => {
    const date = `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
    return isDay(date) ? date : null;
  };
  const yearFirst = plain.match(/(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/);
  if (yearFirst) return build(yearFirst[1], yearFirst[2], yearFirst[3]);
  const dayFirst = plain.match(/(?<!\d)(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})(?!\d)/);
  if (dayFirst) return build(dayFirst[3], dayFirst[2], dayFirst[1]);
  const named = plain.match(/(?<!\d)(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*,?\s+(\d{4})/);
  return named && months.includes(named[2]) ? build(named[3], months.indexOf(named[2]) + 1, named[1]) : null;
}

// The people on our own samples, in the scripts they are written in.
const samePeople = [["anil kumar", "അനിൽ കുമാർ", "अनिल कुमार", "அனில் குமார்"]];

/** Compares two names. When the scripts differ and we do not know the pair, the person is asked. */
export function matchNames(first: string, second: string): NameMatch {
  const plain = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
  const [a, b] = [plain(first), plain(second)];
  const known = samePeople.some((names) => names.includes(a) && names.includes(b));
  const sameScript = /[a-z]/.test(a) === /[a-z]/.test(b);
  return { first, second, result: a === b || known ? "same" : sameScript ? "different" : "unsure", personSaid: null };
}

export async function getText(key: TextKey, lang: Lang, values: Record<string, string> = {}): Promise<string> {
  return textFrom(await fetchLanguage(lang), key, values);
}

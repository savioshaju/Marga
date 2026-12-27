import type { TextKey } from "@/components/words/files";
import { dayInWords } from "@/components/words/dayInWords";
import type { Lang } from "@/components/words/languages";
import type { Paper } from "./parts/types";

/** A word that goes into a sentence. Papers and dates are written in the language of the sentence. */
export type Value = string | number | { paper: Paper } | { papers: Paper[] } | { date: string } | { key: TextKey };

/** One sentence of an answer, before it is written in any language. */
export type Say = { key: TextKey; values?: Record<string, Value>; sources?: string[] };

export type GetText = (key: TextKey, lang: Lang, values?: Record<string, string>) => string | Promise<string>;

async function inWords(value: Value, lang: Lang, getText: GetText): Promise<string> {
  if (typeof value !== "object") return String(value);
  if ("paper" in value) return getText(`paper.${value.paper}`, lang);
  if ("key" in value) return getText(value.key, lang);
  if ("papers" in value) {
    const names = await Promise.all(value.papers.map((paper) => getText(`paper.${paper}`, lang)));
    return names.join(", ");
  }
  return dayInWords(value.date, await getText("date.months", lang), await getText("date.weekdays", lang));
}

/** Writes one sentence in one language. If a translation lost a date or an amount, the English sentence is used. */
export async function write({ key, values = {} }: Say, lang: Lang, getText: GetText): Promise<string> {
  const filled: Record<string, string> = {};
  for (const [name, value] of Object.entries(values)) filled[name] = await inWords(value, lang, getText);
  const text = await getText(key, lang, filled);
  const kept = Object.values(filled).every((word) => text.includes(word));
  return kept || lang === "en" ? text : write({ key, values }, "en", getText);
}

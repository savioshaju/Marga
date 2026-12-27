import type { Lang } from "@/components/words/languages";
import { noticeInWords, ruleInWords } from "@/lib/agent/ruleInWords";
import type { Journey } from "@/lib/agent/types";
import { write, type Say } from "@/lib/agent/write";
import { getText, plainDigits } from "./language";
import { findRule } from "./rules";
import type { DetailName, SourceCard, Translation } from "./types";

/** Our own sentence for a line, filled with the numbers from its record, so a translation can never change them. */
async function inWords(say: Say | null, original: string, from: string, to: Lang): Promise<Translation | null> {
  if (!say || from === to) return null;
  return { original, from, to, text: await write(say, to, getText), numbersKept: true, review: "beta" };
}

/** The official line behind a step. A line from the person's own notice has a source such as "notice:college_date". */
export async function getSource(source: string, journey: Journey, lang: Lang): Promise<SourceCard | null> {
  if (source.startsWith("notice:")) {
    const name = source.slice("notice:".length) as DetailName;
    const detail = journey.notice?.details.find((one) => one.name === name);
    if (!journey.notice || !detail?.original) return null;
    return {
      source,
      officialLine: detail.original,
      officialLang: detail.lang,
      translation: await inWords(noticeInWords(detail), detail.original, detail.lang, lang),
      url: null,
      status: null,
      lastChecked: null,
      beingChecked: false,
      confirmWithOffice: false,
      isSample: journey.notice.isSample,
    };
  }

  const rule = findRule(source);
  if (!rule) return null;
  return {
    source,
    officialLine: rule.officialLine,
    officialLang: rule.officialLang,
    translation: await inWords(ruleInWords(rule), rule.officialLine, rule.officialLang, lang),
    url: rule.url,
    status: rule.status,
    lastChecked: rule.lastChecked,
    beingChecked: false,
    confirmWithOffice: false,
    isSample: rule.isSample,
  };
}

/** Every number in an answer must stand in one of its official lines. No line, no claim. */
export function checkAnswer(text: string, sources: string[]): boolean {
  const lines = sources.map((source) => findRule(source)?.officialLine ?? "").join(" ");
  const allowed = new Set(lines.match(/\d+/g) ?? []);
  return sources.length > 0 && (plainDigits(text).match(/\d+/g) ?? []).every((number) => allowed.has(number));
}

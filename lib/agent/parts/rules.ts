import type { Lang } from "@/components/words/languages";
import records from "./rules.json";
import type { Place, RuleRecord, Service } from "./types";

// The sample rules of our shared schema, word for word.
const all = records as unknown as RuleRecord[];
const refOf = (rule: RuleRecord) => `${rule.id}@${rule.version}`;
const covers = (rule: RuleRecord, service: Service, place: Place) =>
  rule.service === service && (rule.place === "IN" || rule.place === place);

/** The rules in force on one day, in the version of that day. A proposed version counts only when it is switched on. */
export function getRules(service: Service, place: Place, onDate: string, whatIf: string[]): RuleRecord[] {
  const chosen = new Map<string, RuleRecord>();
  for (const rule of all) {
    if (!covers(rule, service, place)) continue;
    const inForce = rule.startsOn !== null && rule.startsOn <= onDate && (rule.endsOn === null || onDate <= rule.endsOn);
    if (rule.status === "proposed" ? whatIf.includes(refOf(rule)) : inForce) chosen.set(rule.id, rule);
  }
  return [...chosen.values()];
}

/** One version of one rule, also an old or a proposed one. */
export function findRule(source: string): RuleRecord | null {
  return all.find((rule) => refOf(rule) === source) ?? null;
}

/**
 * Where the finished papers are handed in. A SAMPLE name, to be replaced by the real office, with its official line.
 * Akshaya centres are only in Kerala. A scholarship goes to the college, so it has no office here.
 */
export function officeToApplyAt(service: Service, place: Place): string | null {
  if (service === "scholarship") return null;
  return place === "IN-KL" ? "Sample Akshaya centre" : "Sample service centre";
}

/** The language an office works in, for the printed slip. */
export const officeLanguage: Record<Place, Lang> = { IN: "en", "IN-KL": "ml" };

/** The changes that are only proposed, for the what-if switch. */
export function proposedRules(service: Service, place: Place): RuleRecord[] {
  return all.filter((rule) => covers(rule, service, place) && rule.status === "proposed");
}

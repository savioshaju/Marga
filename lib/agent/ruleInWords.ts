import { refOf } from "@/lib/planner/makePlan";
import type { Detail, Paper, RuleRecord } from "./parts/types";
import type { Say } from "./write";

export const findRuleIn = (rules: RuleRecord[], source: string) => rules.find((rule) => refOf(rule) === source) ?? null;

/**
 * One rule as one sentence, in any of our languages.
 * The numbers come straight from the rule record, so no translation can change them, and a new rule needs no new words.
 */
export function ruleInWords(rule: RuleRecord): Say {
  const [condition] = rule.when;
  switch (rule.kind) {
    case "paper_needed":
      return condition?.fact === "age"
        ? { key: "rule.paper_above_age", values: { paper: { paper: rule.value.paper }, age: Number(condition.value) } }
        : rule.service === "income_certificate"
          ? { key: "rule.paper_for_paper", values: { paper: { paper: rule.value.paper } } }
          : { key: "rule.paper_needed", values: { paper: { paper: rule.value.paper } } };
    case "test_needed":
      if (condition?.fact === "age") return { key: "rule.test_from_age", values: { age: Number(condition.value) } };
      if (condition?.fact === "challan_history") return { key: "rule.test_after_challan" };
      return { key: "rule.test_when_late", values: { months: Number(condition?.value ?? 0) } };
    case "time_window":
      return { key: "rule.time_window", values: { before: rule.value.monthsBefore, after: rule.value.monthsAfter } };
    case "working_days":
      return { key: "rule.working_days", values: { paper: { paper: rule.value.paper }, days: rule.value.days } };
    case "validity":
      return { key: "rule.validity", values: { paper: { paper: rule.value.paper }, months: rule.value.months } };
    case "fee":
      return { key: "rule.fee", values: { rupees: rule.value.rupees } };
    case "where_to_get":
      return { key: "rule.where_to_get", values: { paper: { paper: rule.value.paper }, office: rule.value.from } };
    case "upload_limit":
      return { key: "rule.upload_limit", values: { kb: rule.value.kbPerPage, pages: rule.value.pagesPerFile } };
    case "last_date":
      return { key: `rule.${rule.value.what}`, values: { date: { date: rule.value.date } } };
  }
}

/** One line of a notice as a sentence in the reader's language. Null for a line that only an AI could translate. */
export function noticeInWords({ name, value }: Detail): Say | null {
  if ((name === "college_date" || name === "last_date") && typeof value === "string") {
    return { key: `rule.${name}`, values: { date: { date: value } } };
  }
  if (name === "fee_rupees" && typeof value === "number") {
    return value === 0 ? { key: "reply.no_fee" } : { key: "rule.fee", values: { rupees: value } };
  }
  if (name === "papers" && Array.isArray(value)) {
    return { key: "reply.papers", values: { papers: { papers: value as Paper[] } } };
  }
  return null;
}

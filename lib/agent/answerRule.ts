import { findNeededBy, papersNeeded, refOf } from "@/lib/planner/makePlan";
import type { RuleRecord } from "./parts/types";
import { noticeInWords, ruleInWords } from "./ruleInWords";
import type { Journey } from "./types";
import type { Topic } from "./understand";
import type { Say } from "./write";

/** Answers a question from the rule records. Null means that no official line answers it, so Marga must not guess. */
export function answerRule(topic: Topic, journey: Journey, rules: RuleRecord[], today: string): Say | null {
  const fromRule = (test: (rule: RuleRecord) => boolean): Say | null => {
    // A rule of the person's own service comes before a rule about one of its papers.
    const found = rules.find((rule) => rule.service === journey.service && test(rule)) ?? rules.find(test);
    return found ? { ...ruleInWords(found), sources: [refOf(found)] } : null;
  };
  const needed = findNeededBy(journey, rules);

  switch (topic) {
    case "eligible": {
      // Who may apply stands only in the person's own notice, so its own words are shown.
      const line = journey.notice?.details.find((detail) => detail.name === "eligibility" && detail.confirmed)?.original;
      return line ? { key: "reply.notice_says", values: { line }, sources: ["notice:eligibility"] } : null;
    }
    case "next": {
      const first = journey.plan?.items.find((item) => item.state !== "ready");
      return first?.lastSafeDay
        ? {
            key: first.isLate ? "reply.too_late" : "reply.apply_by",
            values: { paper: { paper: first.paper }, date: { date: first.lastSafeDay } },
            sources: first.sources,
          }
        : null;
    }
    case "medical":
      return fromRule((rule) => rule.kind === "paper_needed" && rule.value.paper === "form_1a");
    case "test":
      return fromRule((rule) => rule.kind === "test_needed" && rule.status !== "proposed");
    case "validity":
      return fromRule((rule) => rule.kind === "validity" || rule.kind === "time_window");
    case "days":
      return fromRule((rule) => rule.kind === "working_days");
    case "where":
      return fromRule((rule) => rule.kind === "where_to_get");
    case "fee": {
      const fee = journey.notice?.details.find((detail) => detail.name === "fee_rupees" && detail.confirmed);
      const inNotice = fee && noticeInWords(fee);
      return inNotice ? { ...inNotice, sources: ["notice:fee_rupees"] } : fromRule((rule) => rule.kind === "fee");
    }
    case "deadline":
      return needed && { key: "reply.needed_by", values: { date: { date: needed.day } } };
    case "papers": {
      const papers = papersNeeded(journey, rules, journey.facts.submitOn ?? needed?.day ?? today);
      const sources = rules.filter((rule) => rule.kind === "paper_needed" && papers.includes(rule.value.paper));
      return papers.length > 0 ? { key: "reply.papers", values: { papers: { papers } }, sources: sources.map(refOf) } : null;
    }
  }
}

import type { Condition, Paper, RuleRecord } from "@/lib/agent/parts/types";
import type { Journey } from "@/lib/agent/types";
import { addDays, addMonths, ageOn } from "./dates";
import { lastSafeDay, spareDays } from "./lastSafeDay";
import type { Plan, PlanItem } from "./types";

/** The order of our shared schema. Papers with the same last safe day keep it. */
const paperOrder: Paper[] = [
  "income_certificate",
  "ration_card",
  "old_licence",
  "form_2",
  "form_1",
  "form_1a",
  "photo",
  "fee",
];

export const refOf = (rule: RuleRecord) => `${rule.id}@${rule.version}`;

/** Whether one condition of a rule is true for this person on the day they submit. An unknown fact is never true. */
function holds({ fact, is, value }: Condition, facts: Journey["facts"], submitOn: string): boolean {
  if (fact === "months_after_expiry") {
    if (!facts.licenceExpiry) return false;
    // Exactly one year later is still inside the year, so compare dates and never count months.
    const limit = addMonths(facts.licenceExpiry, Number(value));
    return is === "over" ? submitOn > limit : is === "at_least" ? submitOn >= limit : submitOn === limit;
  }
  const known = fact === "age" ? facts.birthDate && ageOn(facts.birthDate, submitOn) : facts.challanHistory;
  if (known === null) return false;
  return is === "over" ? known > value : is === "at_least" ? known >= value : known === value;
}

/** Whether a rule counts for this person. A rule with no conditions counts for everyone. */
export const applies = (rule: RuleRecord, journey: Journey, submitOn: string) =>
  rule.when.every((condition) => holds(condition, journey.facts, submitOn));

/** The day every paper must be in hand, and where it comes from. Null while no day is known. */
export function findNeededBy(
  { facts }: Journey,
  rules: RuleRecord[],
): { day: string; why: Plan["neededByWhy"] } | null {
  // The dates of our sample notice come from its rules, so an approved change reaches the plan.
  const noticeDay = (what: "college_date" | "last_date", read: string | null) => {
    for (const rule of rules) {
      if (rule.kind === "last_date" && rule.value.notice === facts.noticeId && rule.value.what === what) {
        return rule.value.date;
      }
    }
    return read;
  };
  const days = [
    { day: noticeDay("college_date", facts.collegeDate), why: "college_date" as const },
    { day: noticeDay("last_date", facts.lastDate), why: "last_date" as const },
    { day: facts.submitOn, why: "chosen_day" as const },
  ];
  let first: { day: string; why: Plan["neededByWhy"] } | null = null;
  for (const { day, why } of days) {
    if (day && (!first || day < first.day)) first = { day, why };
  }
  return first;
}

/** The papers this person needs, from the rules and from their notice. */
export function papersNeeded(journey: Journey, rules: RuleRecord[], submitOn: string): Paper[] {
  const needed = new Set<Paper>();
  const itself = paperOrder.find((paper) => paper === journey.service);
  if (itself) needed.add(itself); // someone who wants an income certificate needs one paper: the certificate

  for (const rule of rules) {
    if (rule.service !== journey.service || !applies(rule, journey, submitOn)) continue;
    if (rule.kind === "paper_needed" && !itself) needed.add(rule.value.paper);
    if (rule.kind === "fee" && rule.value.rupees > 0) needed.add("fee");
  }
  const listed = journey.notice?.details.find((detail) => detail.name === "papers" && detail.confirmed)?.value;
  if (Array.isArray(listed)) (listed as Paper[]).forEach((paper) => needed.add(paper));

  return paperOrder.filter((paper) => needed.has(paper));
}

/** What is known about a paper, from the person's own answer and from its check. */
export function stateOf(answer: Journey["papers"][number] | undefined): PlanItem["state"] {
  if (answer?.have === "no") return "missing";
  if (answer?.have !== "yes") return "not_asked";
  if (answer.check?.result === "ready") return "ready";
  return answer.check?.result === "fix" ? "fix" : "not_checked";
}

function makeItem(paper: Paper, journey: Journey, rules: RuleRecord[], neededBy: string, today: string): PlanItem {
  const state = stateOf(journey.papers.find((answer) => answer.paper === paper));
  const sources: RuleRecord[] = [];
  const needs: Paper[] = [];
  let getFrom: string | null = null;
  let link: string | null = null;
  let rupees: number | null = null;
  let workingDays = 0;
  let office: RuleRecord["office"] = null;

  const isService = rules.some((rule) => rule.service === paper);
  for (const rule of rules) {
    const own = rule.service === paper; // a rule about getting this very paper
    if (rule.kind === "paper_needed") {
      if (own) needs.push(rule.value.paper);
      if (own || (!isService && rule.value.paper === paper)) sources.push(rule);
    } else if (rule.kind === "fee" && (own || (paper === "fee" && rule.service === journey.service))) {
      rupees = rule.value.rupees;
      sources.push(rule);
    } else if (rule.kind === "where_to_get" && rule.value.paper === paper) {
      getFrom = rule.value.from;
      link = rule.value.link;
      sources.push(rule);
    } else if (rule.kind === "working_days" && rule.value.paper === paper) {
      workingDays = rule.value.days;
      office = rule.office;
      sources.push(rule);
    } else if (rule.kind === "validity" && rule.value.paper === paper) {
      sources.push(rule);
    }
  }

  const safeDay = state === "ready" ? null : lastSafeDay(neededBy, workingDays, office);
  return {
    paper,
    state,
    getFrom,
    link,
    needs,
    rupees,
    workingDays,
    readyBy: safeDay && addDays(neededBy, -spareDays),
    lastSafeDay: safeDay,
    isLate: safeDay !== null && safeDay < today,
    sources: sources.map(refOf),
  };
}

/**
 * Turns what we know into a plan. Plain code, no AI: the same journey, rules and day always give the same plan.
 * Ask `findNeededBy` first, because there is no plan without a day.
 */
export function makePlan(journey: Journey, rules: RuleRecord[], today: string): Plan {
  const needed = findNeededBy(journey, rules);
  if (!journey.service || !needed) throw new Error("makePlan needs a service and a day");
  const submitOn = journey.facts.submitOn ?? needed.day;

  const items = papersNeeded(journey, rules, submitOn).map((paper) =>
    makeItem(paper, journey, rules, needed.day, today),
  );
  // On the same day, a paper that is already in hand comes after the ones still to get. Ready papers go to the end,
  // because "~" comes after every date. Sorting keeps the order of papers that are equal in both.
  const order = ({ lastSafeDay, state }: PlanItem) => `${lastSafeDay ?? "~"} ${state === "not_checked" ? 1 : 0}`;
  items.sort((a, b) => (order(a) < order(b) ? -1 : order(a) === order(b) ? 0 : 1));

  let opensOn: string | null = null;
  for (const rule of rules) {
    if (rule.kind !== "time_window" || !journey.facts.licenceExpiry) continue;
    const opens = addMonths(journey.facts.licenceExpiry, -rule.value.monthsBefore);
    if (opens > today) opensOn = opens;
  }

  return {
    service: journey.service,
    place: journey.place,
    madeOn: today,
    submitOn,
    neededBy: needed.day,
    neededByWhy: needed.why,
    opensOn,
    testNeeded: rules.some((rule) => rule.kind === "test_needed" && applies(rule, journey, submitOn)),
    items,
    rulesUsed: rules.filter((rule) => rule.kind !== "upload_limit").map(refOf),
    whatIf: journey.whatIf,
  };
}

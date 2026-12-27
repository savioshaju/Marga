import { addMonths } from "@/lib/planner/dates";
import { refOf } from "@/lib/planner/makePlan";
import type { Turn } from "./turn";
import type { Say } from "./write";

/** Until when a licence can be renewed without a driving test. Said as soon as its expiry date is known. */
export function sayTestLimit({ journey, rules, today }: Turn): Say[] {
  const { licenceExpiry } = journey.facts;
  for (const rule of rules) {
    const [condition] = rule.when;
    if (!licenceExpiry || rule.kind !== "test_needed" || condition?.fact !== "months_after_expiry") continue;
    const limit = addMonths(licenceExpiry, Number(condition.value));
    const sources = [refOf(rule)];
    return limit < today
      ? [{ key: "reply.test_needed", sources }]
      : [{ key: "reply.no_test_until", values: { date: { date: limit } }, sources }];
  }
  return [];
}

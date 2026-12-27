import type { Plan } from "./types";

type Papers = Plan["items"][number]["paper"][];

/** What a proposed rule would change for one person. */
export type PlanChange = { gone: Papers; added: Papers; test: "needed" | "not_needed" | null };

export function comparePlans(before: Plan, after: Plan): PlanChange {
  const papers = (plan: Plan): Papers => plan.items.map((item) => item.paper);
  return {
    gone: papers(before).filter((paper) => !papers(after).includes(paper)),
    added: papers(after).filter((paper) => !papers(before).includes(paper)),
    test: before.testNeeded === after.testNeeded ? null : after.testNeeded ? "needed" : "not_needed",
  };
}

import type { Paper, Place, Service } from "@/lib/agent/parts/types";

/** The answer to "What do I do first, and by which day?" */
export type Plan = {
  service: Service;
  place: Place;
  madeOn: string;
  /** The day the rules are tested for. */
  submitOn: string;
  /** The day every paper must be in hand. */
  neededBy: string;
  neededByWhy: "college_date" | "last_date" | "chosen_day";
  /** The first day they can apply, if it is still too early. */
  opensOn: string | null;
  testNeeded: boolean;
  /** The earliest last safe day first, so the first one is what to do first. Ready papers come last. */
  items: PlanItem[];
  /** Every rule the planner read, with its version, even if it did not apply to this person. */
  rulesUsed: string[];
  /** Proposed rules that were switched on. */
  whatIf: string[];
};

export type PlanItem = {
  paper: Paper;
  state: "ready" | "fix" | "missing" | "not_checked" | "not_asked";
  getFrom: string | null;
  link: string | null;
  needs: Paper[];
  rupees: number | null;
  workingDays: number;
  readyBy: string | null;
  lastSafeDay: string | null;
  isLate: boolean;
  sources: string[];
};

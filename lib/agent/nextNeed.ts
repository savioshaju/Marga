import { findNeededBy, papersNeeded } from "@/lib/planner/makePlan";
import type { Condition, Paper, RuleRecord, Service } from "./parts/types";
import type { Journey } from "./types";

export type Detail = "which_state" | "licence_expiry" | "birth_date" | "submit_on" | "challan_history";

/** The one thing to ask for next. */
export type Need =
  | { kind: "service" }
  | { kind: "new_plan" } // they asked for another service while they still have a plan
  | { kind: "document"; docType: "old_licence" | "scholarship_notice" }
  | { kind: "detail"; ask: Detail }
  | { kind: "paper"; paper: Paper }
  | { kind: "show"; paper: Paper } // they have the paper and can show it now
  | { kind: "same_person"; paper: Paper }
  | { kind: "done" };

/** Marga asks for details in four questions or fewer. */
export const mostQuestions = 4;

/** One photo of this document answers several questions at once, so Marga asks for it first. */
const mainDocument: Partial<Record<Service, "old_licence" | "scholarship_notice">> = {
  licence_renewal: "old_licence",
  scholarship: "scholarship_notice",
};

/** The next detail that a rule needs. The rules decide what is asked, so a new service needs no new code. */
function missingDetail(journey: Journey, rules: RuleRecord[], neededBy: string | null): Detail | null {
  const { service, facts, questionsAsked } = journey;
  const looksAt = (fact: Condition["fact"]) => rules.some((rule) => rule.when.some((one) => one.fact === fact));
  if (!rules.some((rule) => rule.service === service)) return "which_state"; // no rules yet, because they differ by state
  if (!facts.licenceExpiry && looksAt("months_after_expiry")) return "licence_expiry";
  if (!facts.birthDate && looksAt("age")) return "birth_date";
  if (!neededBy) return "submit_on";
  // Only a proposed rule looks at challans, so this question never pushes Marga over its limit.
  const askChallans = facts.challanHistory === null && looksAt("challan_history") && questionsAsked < mostQuestions;
  return askChallans ? "challan_history" : null;
}

/** Looks at the journey and finds the next thing to ask for. Nothing that is already known is asked again. */
export function nextNeed(journey: Journey, rules: RuleRecord[], askForDocument: boolean): Need {
  const { service, facts, notice } = journey;
  if (!service) return { kind: "service" };

  const docType = mainDocument[service];
  const known = docType === "old_licence" ? facts.licenceExpiry : (notice ?? facts.submitOn);
  if (docType && !known && askForDocument) return { kind: "document", docType };

  const needed = findNeededBy(journey, rules);
  const ask = missingDetail(journey, rules, needed?.day ?? null);
  if (ask || !needed) return { kind: "detail", ask: ask ?? "submit_on" };

  const papers = papersNeeded(journey, rules, facts.submitOn ?? needed.day);
  const answerTo = (paper: Paper) => journey.papers.find((answer) => answer.paper === paper);
  const unsure = papers.find((paper) => answerTo(paper)?.check?.result === "ask_person");
  if (unsure) return { kind: "same_person", paper: unsure };
  const unasked = papers.find((paper) => !["yes", "no"].includes(answerTo(paper)?.have ?? ""));
  return unasked ? { kind: "paper", paper: unasked } : { kind: "done" };
}

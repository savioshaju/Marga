import { findNeededBy, papersNeeded, refOf } from "@/lib/planner/makePlan";
import { visitorId } from "./journey";
import { nextNeed, type Need } from "./nextNeed";
import type { ScamSign } from "./scam";
import * as joinedParts from "./parts";
import type { DocumentCheck, Paper, Reading, RefusalCode, RuleRecord, Service, WhoAnswered } from "./parts/types";
import type { Journey, UserMessage } from "./types";
import type { Say } from "./write";

export type Parts = typeof joinedParts;

/** Everything one turn works with. */
export type Turn = {
  readonly message: UserMessage;
  readonly today: string;
  readonly parts: Parts;
  /** True when a page is there that can take a photo or a file. */
  readonly canUpload: boolean;
  journey: Journey;
  rules: RuleRecord[];
  /** What Marga still needs to know. */
  need: Need;
  /** The question that was open before this message. Asking it again is not a new question. */
  open: Need | null;
  /** Something the message itself asked for. It goes before everything that is missing. */
  wish: Need | null;
  /** False once the person wants to type instead of showing the main document. */
  askForDocument: boolean;
  refusal: RefusalCode | null;
  /** The message looks like a trick that someone sent them: what gives it away, and its words with private numbers hidden. */
  scam: { signs: ScamSign[]; text: string } | null;
  /** A document that is not in the journey yet. */
  unread: Reading | null;
  /** A document that is read but not checked. `paper` is null when it is not one of our papers. */
  unchecked: { paper: Paper | null; reading: Reading } | null;
  /** The answer to a question about a rule. */
  answer: Say | null;
  /** Words that no plain code understood. */
  unknown: string | null;
  /** The message was only talk, such as thanks. A finished plan is not said again after it. */
  onlyTalk: boolean;
  /** A paper they have just said they do not have. */
  missing: Paper | null;
  /** What Marga will say, in order, and the buttons below it. */
  say: Say[];
  buttons: string[];
  /** An answer in the AI's own words. It is kept only after the check against its official lines. */
  written: { text: string; by: WhoAnswered; warns?: boolean } | null;
};

/** The rules for this journey: those of its service, and those of each paper that is a service itself. */
export async function collectRules(journey: Journey, today: string, parts: Parts = joinedParts): Promise<RuleRecord[]> {
  const { service, place, facts, notice, whatIf } = journey;
  if (!service) return [];
  const onDate = facts.submitOn ?? [facts.collegeDate, facts.lastDate].filter((day) => day !== null).sort()[0] ?? today;
  const own = await parts.getRules(service, place, onDate, whatIf);

  const papers = new Set<string>(own.flatMap((rule) => (rule.kind === "paper_needed" ? [rule.value.paper] : [])));
  const listed = notice?.details.find((detail) => detail.name === "papers")?.value;
  if (Array.isArray(listed)) listed.forEach((paper) => papers.add(paper));
  const others = (["income_certificate"] satisfies Service[]).filter((paper) => paper !== service && papers.has(paper));
  const more = await Promise.all(others.map((paper) => parts.getRules(paper, place, onDate, whatIf)));
  return [own, ...more].flat();
}

/** A paper that is valid on one day may have ended by another, so a new submission day tests it again. */
function testAgain(check: DocumentCheck, day: string): DocumentCheck {
  const { expiresOn, checkedFor, reasons } = check;
  const byNotice = reasons.includes("expired") && expiresOn !== null && expiresOn >= checkedFor;
  if (day === checkedFor || !expiresOn || byNotice || check.paper === "old_licence" || check.result === "ask_person") {
    return check;
  }
  const now: DocumentCheck["reasons"] = reasons.filter((reason) => reason !== "expired");
  if (expiresOn < day) now.push("expired");
  return { ...check, checkedFor: day, reasons: now, result: now.length > 0 ? "fix" : "ready" };
}

/** Finds the rules again and what is missing now. Runs after everything that can change the journey. */
export async function refresh(turn: Turn): Promise<void> {
  const { journey, today, parts } = turn;
  turn.rules = await collectRules(journey, today, parts);
  const needed = findNeededBy(journey, turn.rules);
  if (needed) {
    const day = journey.facts.submitOn ?? needed.day;
    for (const paper of papersNeeded(journey, turn.rules, day)) {
      if (!journey.papers.some((answer) => answer.paper === paper)) journey.papers.push({ paper, have: null, check: null });
    }
    for (const answer of journey.papers) if (answer.check) answer.check = testAgain(answer.check, day);
  }
  turn.need = turn.wish ?? nextNeed(journey, turn.rules, turn.askForDocument);
}

/** Asks the AI about something no fixed answer covers. Null when it is off, or when its answer holds a number our lines do not. */
export async function askFreely(turn: Turn, question: string): Promise<Turn["written"]> {
  const rules = turn.rules.map(refOf);
  const { need } = turn;
  const waiting = need.kind === "detail" ? need.ask : need.kind === "paper" ? need.paper : "";
  const answer = await turn.parts.askAi({
    job: "write",
    lang: turn.journey.lang,
    text: question,
    options: [turn.journey.service ?? "", waiting],
    rules,
    image: null,
    visitorId: visitorId(),
  });
  if ("error" in answer || !answer.text || /^\W*none\W*$/i.test(answer.text)) return null;
  // The AI starts with this word when what it was shown is a trick. The warning stands even if its words are dropped.
  const warns = /^\W*SCAM\b/.test(answer.text);
  const text = warns ? answer.text.replace(/^\W*SCAM\b\W*/, "") : answer.text;
  // With no lines to check a number against, the answer may hold none at all, in any script.
  const sound =
    rules.length > 0 && !warns ? await turn.parts.checkAnswer(text, rules) : !/\p{Nd}/u.test(text);
  if (warns) return { text: sound ? text : "", by: answer.answeredBy, warns };
  return sound ? { text, by: answer.answeredBy } : null;
}

/** Marga's own words on why a message looks like a trick. Null when the AI is off or says more than it may. */
export async function askWarning(turn: Turn): Promise<Turn["written"]> {
  const { signs, text } = turn.scam!;
  const answer = await turn.parts.askAi({
    job: "warn",
    lang: turn.journey.lang,
    text,
    options: signs,
    rules: [],
    image: null,
    visitorId: visitorId(),
  });
  if ("error" in answer || !answer.text || /^\W*none\W*$/i.test(answer.text) || /\p{Nd}/u.test(answer.text)) return null;
  return { text: answer.text, by: answer.answeredBy, warns: true };
}

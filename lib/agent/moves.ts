import { applies, findNeededBy, makePlan, refOf } from "@/lib/planner/makePlan";
import type { Plan } from "@/lib/planner/types";
import type { DetailName, DocType, DocumentCheck, Paper, RuleRecord } from "./parts/types";
import { findRuleIn, ruleInWords } from "./ruleInWords";
import { sayTestLimit } from "./testLimit";
import { isForm } from "./scam";
import { askFreely, askWarning, type Turn } from "./turn";
import type { Move } from "./types";
import { isQuestion } from "./understand";
import type { Say } from "./write";

/** Does one move. True means that Marga now has something to say, so the turn is over. */
type DoMove = (turn: Turn) => Promise<boolean>;

/** Adds the next question and its buttons. */
function askNext(turn: Turn): void {
  const { journey, need, rules, parts, canUpload } = turn;
  const ask = (key: Say["key"], buttons: string[], values: Say["values"] = {}) => {
    turn.say.push({ key, values });
    turn.buttons = buttons;
  };
  const count = () => {
    const again = journey.questionsAsked > 0 && JSON.stringify(need) === JSON.stringify(turn.open);
    if (!again) journey.questionsAsked += 1;
  };
  const waysToShow = (docType: DocType) => [
    ...(canUpload ? ["button.take_photo"] : []),
    ...(parts.samples.some((sample) => sample.docType === docType) ? ["button.try_sample"] : []),
  ];

  switch (need.kind) {
    case "service":
      count();
      ask("question.what_do_you_need", ["service.scholarship", "service.licence_renewal", "service.income_certificate"]);
      break;
    case "new_plan":
      ask("question.new_plan", ["button.start_new", "button.keep_old"]);
      break;
    case "document":
      ask(need.docType === "old_licence" ? "question.show_licence" : "question.show_notice", [
        ...waysToShow(need.docType),
        "button.type_dates",
      ]);
      break;
    case "detail":
      count();
      ask(
        `question.${need.ask}`,
        need.ask === "which_state"
          ? ["place.IN-KL", "place.other"]
          : need.ask === "challan_history"
            ? ["button.yes", "button.no"]
            : ["button.send_date", ...(need.ask === "licence_expiry" ? waysToShow("old_licence") : [])],
      );
      break;
    case "paper": {
      const unsure = journey.papers.some(({ paper, have }) => paper === need.paper && have === "not_sure");
      const fee = need.paper === "fee" && rules.find((rule) => rule.kind === "fee" && rule.service === journey.service);
      if (unsure) turn.say.push({ key: "reply.if_unsure" });
      if (fee) turn.say.push({ ...ruleInWords(fee), sources: [refOf(fee)] });
      ask("question.have_paper", ["button.yes", "button.no", ...(unsure ? [] : ["button.not_sure"])], {
        paper: { paper: need.paper },
      });
      break;
    }
    case "show":
      ask("question.show_paper", [...waysToShow(need.paper), "button.check_later"], { paper: { paper: need.paper } });
      break;
    case "same_person": {
      const match = journey.papers.find(({ paper }) => paper === need.paper)?.check?.nameMatch;
      ask("question.same_person", ["button.yes", "button.no"], { first: match?.first ?? "", second: match?.second ?? "" });
    }
  }
}

const ask: DoMove = async (turn) => {
  askNext(turn);
  return true;
};

/** Says no, says what Marga can do instead, and goes on with the open question, so nobody gets stuck. */
const refuse: DoMove = async (turn) => {
  turn.say = [{ key: `refusal.${turn.refusal!}` }, { key: `instead.${turn.refusal!}` }];
  if (turn.refusal !== "need_help") askNext(turn); // no form question right after that
  return true;
};

/** Stops at a trick: a warning, Marga's own words on why, and whom to call. No form question follows. */
const warn: DoMove = async (turn) => {
  turn.written = await askWarning(turn);
  turn.say = [
    { key: "scam.warning" },
    // Without the AI's words, the signs are named one by one.
    ...(turn.written ? [] : turn.scam!.signs.map((sign): Say => ({ key: `sign.${sign}` }))),
    { key: "scam.what_now" },
  ];
  return true;
};

const papers: DocType[] = ["income_certificate", "ration_card", "old_licence", "form_2", "form_1", "form_1a", "photo", "fee"];
const isPaper = (docType: DocType): docType is Paper => papers.includes(docType);

/** Takes the confirmed details of a document into the journey, or asks for the main document. */
const read: DoMove = async (turn) => {
  const { unread: reading, journey, message } = turn;
  if (!reading) return ask(turn);
  turn.unread = null;

  const value = (name: DetailName) => {
    const found = reading.details.find((detail) => detail.name === name && detail.confirmed)?.value;
    return typeof found === "string" ? found : null;
  };
  const { facts } = journey;
  if (reading.docType === "scholarship_notice" && !message.paper) {
    journey.notice = reading;
    facts.noticeId = reading.noticeId;
    facts.collegeDate = value("college_date");
    facts.lastDate = value("last_date");
    facts.certificateFrom = value("certificate_from");
    if (facts.collegeDate && facts.lastDate && facts.collegeDate < facts.lastDate) {
      // The trap in many notices: the college stops earlier than the last date.
      turn.say.push({
        key: "reply.college_first",
        values: { last: { date: facts.lastDate }, date: { date: facts.collegeDate } },
        sources: ["notice:last_date", "notice:college_date"],
      });
    }
    return false;
  }
  if (reading.docType === "old_licence" && (message.paper ?? "old_licence") === "old_licence") {
    facts.holderName = value("holder_name") ?? facts.holderName;
    facts.birthDate = value("birth_date") ?? facts.birthDate;
    facts.licenceExpiry = value("expiry_date") ?? facts.licenceExpiry;
    facts.vehicleClass = value("vehicle_class") ?? facts.vehicleClass;
    turn.say.push(...sayTestLimit(turn));
  }
  turn.unchecked = { paper: message.paper ?? (isPaper(reading.docType) ? reading.docType : null), reading };
  return false;
};

function sayCheck({ paper, result, reasons, expiresOn }: DocumentCheck, rules: RuleRecord[]): Say[] {
  if (result === "ask_person") return [];
  if (result === "ready") return [{ key: "reply.paper_ready", values: { paper: { paper } } }];
  const validity = rules.filter((rule) => rule.kind === "validity" && rule.value.paper === paper).map(refOf);
  return [
    { key: "reply.paper_fix", values: { paper: { paper } } },
    ...reasons.map((reason): Say =>
      reason === "expired" && expiresOn
        ? { key: "reply.ended_on", values: { date: { date: expiresOn } }, sources: validity }
        : { key: `fix.${reason}` },
    ),
  ];
}

/** Checks a document: first for the signs of a spam form, then as one of the papers. Or asks to see the paper. */
const check: DoMove = async (turn) => {
  const { unchecked, journey, parts, rules } = turn;
  if (!unchecked) return ask(turn);
  turn.unchecked = null;

  const { paper, reading } = unchecked;
  if (isForm(reading.docType)) {
    const form = await parts.checkForm(reading);
    turn.say.push({ key: `form.${form.result}`, sources: form.officialRule ? [form.officialRule] : [] });
    turn.say.push(...form.signs.map(({ sign }): Say => ({ key: `sign.${sign}` })));
    if (form.result === "warning") {
      turn.say.push({ key: "scam.what_now" });
      return true;
    }
  } else if (!paper) {
    turn.say.push({ key: "reply.unknown_document" });
  }
  if (!paper) {
    askNext(turn);
    return true;
  }

  const result = await parts.checkDocument(paper, reading, journey);
  const answer = journey.papers.find((one) => one.paper === paper);
  if (answer) Object.assign(answer, { have: "yes", check: result });
  else journey.papers.push({ paper, have: "yes", check: result });
  turn.say.push(...sayCheck(result, rules));
  return false;
};

/** Where a missing paper comes from, what it needs and how long it takes. */
function sayHowToGet(paper: Paper, plan: Plan, rules: RuleRecord[]): Say[] {
  const sources = plan.items.find((item) => item.paper === paper)?.sources ?? [];
  const lines = (["where_to_get", "paper_needed", "working_days"] as const).flatMap((kind) =>
    sources.flatMap((source): Say[] => {
      const rule = findRuleIn(rules, source);
      const helps = rule?.kind === kind && (kind !== "paper_needed" || rule.service === paper);
      return helps ? [{ ...ruleInWords(rule), sources: [source] }] : [];
    }),
  );
  return lines.length > 0 ? lines : [{ key: "reply.added", values: { paper: { paper } } }];
}

/** The whole plan in one or two sentences. Every part of it has its own line on the screen. */
function saySummary(turn: Turn, plan: Plan): Say[] {
  const say: Say[] = [];
  const sourcesOf = (kind: RuleRecord["kind"]) =>
    turn.rules.filter((rule) => rule.kind === kind && applies(rule, turn.journey, plan.submitOn)).map(refOf);
  if (plan.opensOn) {
    say.push({ key: "reply.opens_on", values: { date: { date: plan.opensOn } }, sources: sourcesOf("time_window") });
  }
  if (plan.testNeeded) say.push({ key: "reply.test_needed", sources: sourcesOf("test_needed") });

  // The plan beside this answer marks its first paper with "Do this first", so the answer names the same one.
  const first = plan.items[0];
  const isAllInHand = plan.items.every(({ state }) => state === "ready" || state === "not_checked");
  if (!isAllInHand && first.lastSafeDay) {
    say.push({
      key: first.isLate ? "reply.too_late" : "reply.apply_by",
      values: { paper: { paper: first.paper }, date: { date: first.lastSafeDay } },
      sources: first.sources,
    });
  } else {
    const allChecked = plan.items.every(({ state }) => state === "ready");
    say.push({ key: allChecked ? "reply.all_ready" : "reply.have_all", values: { date: { date: plan.neededBy } } });
  }
  return say;
}

/** Makes the plan again, answers a question about a rule, or sums up a finished plan. */
const plan: DoMove = async (turn) => {
  const { journey, rules, today, answer, unknown, missing } = turn;
  if (findNeededBy(journey, rules)) journey.plan = makePlan(journey, rules, today);
  if (missing && journey.plan) turn.say.push(...sayHowToGet(missing, journey.plan, rules));
  turn.missing = null;

  if (answer || unknown) {
    turn.answer = null;
    turn.unknown = null;
    if (answer) turn.say.push(answer);
    else if (unknown) {
      turn.written = await askFreely(turn, unknown);
      if (turn.written?.warns) {
        turn.say = [{ key: "scam.warning" }, { key: "scam.what_now" }];
        return true;
      }
      if (!turn.written) {
        turn.say.push({ key: isQuestion(unknown) ? "reply.no_line" : "reply.not_understood" }, { key: "reply.you_can_ask" });
      }
    }
    askNext(turn);
    return true;
  }
  if (turn.need.kind !== "done" || !journey.plan) return false;
  turn.say.push(...saySummary(turn, journey.plan));
  return true;
};

export const moves: Record<Move, DoMove> = { ask, read, check, plan, refuse, warn };

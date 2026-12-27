import { ageOn } from "@/lib/planner/dates";
import { answerRule } from "./answerRule";
import { newJourney, visitorId } from "./journey";
import { nextNeed, type Detail } from "./nextNeed";
import type { DocType, MaskedText, Paper, Reading, Service, WhoAnswered } from "./parts/types";
import { readScam } from "./scam";
import { sayTestLimit } from "./testLimit";
import { refresh, type Turn } from "./turn";
import { asksAbout, asksHow, asksWhich, isAboutBirth, isGreeting, isOutside, isQuestion, isScrap, pickPlace, pickService, smallTalk, wantsToApply, yesOrNo } from "./understand";

/** The services a document can belong to. The first one is meant when nothing else is known. */
const belongsTo: Partial<Record<DocType, Service[]>> = {
  scholarship_notice: ["scholarship"],
  income_certificate: ["income_certificate", "scholarship"],
  old_licence: ["licence_renewal"],
  form_1: ["licence_renewal"],
  form_1a: ["licence_renewal"],
  form_2: ["licence_renewal"],
};

/** Starts the journey of one service. If that would replace a plan, Marga asks first and this gives false. */
function start(turn: Turn, service: Service): boolean {
  const { journey } = turn;
  if (journey.service === service) return true;
  if (journey.plan) {
    turn.wish = { kind: "new_plan" };
    return false;
  }
  if (journey.service) turn.journey = newJourney(journey.lang, journey);
  turn.journey.service = service;
  turn.askForDocument = true;
  return true;
}

/** Starts a service because they asked for it, and says at once that they can ask about it. */
function offer(turn: Turn, service: Service): boolean {
  const before = turn.journey.service;
  if (!start(turn, service)) return false;
  if (before !== service) turn.say.push({ key: `reply.help_${service}` });
  return true;
}

function hearDocument(turn: Turn, reading: Reading): void {
  const services = belongsTo[reading.docType];
  const { service } = turn.journey;
  // When Marga asked for one paper and got another, the check says so. That is not a new journey.
  const isNew = !turn.message.paper && services && !(service && services.includes(service));
  if (!isNew || start(turn, services[0])) turn.unread = reading;
}

function hearDate(turn: Turn, ask: Detail, day: string): void {
  const { journey, today } = turn;
  if (ask === "submit_on") {
    if (day >= today) journey.facts.submitOn = day;
    else turn.say.push({ key: "error.day_passed" });
  } else if (ask === "birth_date") {
    if (day < today && ageOn(day, today) <= 120) journey.facts.birthDate = day;
    else turn.say.push({ key: "error.check_date" });
  } else if (ask === "licence_expiry") {
    if (Math.abs(ageOn(day, today)) <= 60) {
      journey.facts.licenceExpiry = day;
      turn.say.push(...sayTestLimit(turn));
    } else {
      turn.say.push({ key: "error.check_date" });
    }
  }
}

/** Yes, No or Not sure. `paper` is null when it was typed, and then it answers the open question. */
function hearYesOrNo(turn: Turn, said: "yes" | "no" | "not_sure", paper: Paper | null): void {
  const { journey, need, parts, today } = turn;
  const about = paper ?? (need.kind === "paper" || need.kind === "same_person" ? need.paper : null);
  if (!about) {
    if (need.kind === "document" && said !== "yes") turn.askForDocument = false;
    if (need.kind === "detail" && need.ask === "challan_history" && said !== "not_sure") {
      journey.facts.challanHistory = said === "yes";
    }
    return;
  }

  let answer = journey.papers.find((one) => one.paper === about);
  if (!answer) journey.papers.push((answer = { paper: about, have: null, check: null }));
  const { check } = answer;
  if (check?.result === "ask_person" && check.nameMatch) {
    if (said === "not_sure") return;
    check.nameMatch.personSaid = said === "yes";
    check.result = said === "yes" ? "ready" : "fix";
    if (said === "no") check.reasons.push("name_differs");
    return;
  }

  answer.have = said;
  answer.check = null;
  if (said === "no") turn.missing = about;
  if (said !== "yes") return;
  if (about === "photo" || about === "fee") {
    // There is nothing to check on these two, so having them is enough.
    const checkedFor = journey.plan?.submitOn ?? today;
    answer.check = { paper: about, result: "ready", reasons: [], expiresOn: null, checkedFor, nameMatch: null };
  } else if (turn.canUpload || parts.samples.some((sample) => sample.docType === about)) {
    turn.wish = { kind: "show", paper: about };
  }
}

function hearPlace(turn: Turn, place: "IN-KL" | "other"): void {
  if (place === "IN-KL") turn.journey.place = place;
  else if (turn.journey.service !== "licence_renewal") turn.say.push({ key: "reply.other_state" });
}

async function hearButton(turn: Turn): Promise<void> {
  const { button, paper, text } = turn.message;
  switch (button) {
    case "service.scholarship":
    case "service.income_certificate":
    case "service.licence_renewal":
      offer(turn, button.slice("service.".length) as Service);
      break;
    case "place.IN-KL":
      hearPlace(turn, "IN-KL");
      break;
    case "place.other":
      hearPlace(turn, "other");
      break;
    case "button.yes":
      hearYesOrNo(turn, "yes", paper);
      break;
    case "button.no":
      hearYesOrNo(turn, "no", paper);
      break;
    case "button.not_sure":
      hearYesOrNo(turn, "not_sure", paper);
      break;
    case "button.change": {
      const answer = turn.journey.papers.find((one) => one.paper === paper);
      if (answer) Object.assign(answer, { have: null, check: null });
      break;
    }
    case "button.type_dates":
      turn.askForDocument = false;
      turn.open = null;
      break;
    case "button.send_date": {
      const day = text && (await turn.parts.toDate(text));
      const { need } = turn;
      if (!day) turn.say.push({ key: "error.check_date" });
      else if (need.kind === "detail") hearDate(turn, need.ask, day);
      break;
    }
    // Every other button, such as "Go on" or "Check it later", only asks for the next step.
  }
}

/** What a message asks for: one of our services, something we do not do, or nothing that can be told. */
type Wanted = Service | "another_service";

/** Plain code decides first. Only when it cannot, the AI may pick from our list. */
async function pickAnyService(turn: Turn, text: string): Promise<{ service: Wanted; by: WhoAnswered } | null> {
  const found = pickService(text);
  if (found) return { service: found, by: "code" };
  if (isOutside(text)) return { service: "another_service", by: "code" };
  // A plain question goes straight to the AI for an answer: asking it to pick first would only make the person wait.
  if (isGreeting(text) || isScrap(text) || (isQuestion(text) && !wantsToApply(text))) return null;
  const options: Wanted[] = ["scholarship", "income_certificate", "licence_renewal", "another_service"];
  const answer = await turn.parts.askAi({
    job: "pick",
    lang: null,
    text,
    options,
    rules: [],
    image: null,
    visitorId: visitorId(),
  });
  if ("error" in answer) return null;
  // A model may add quotes or a full stop around the word it picked.
  const said = answer.text?.toLowerCase().replace(/[^a-z_]/g, "");
  const service = options.find((option) => option === said);
  return service ? { service, by: answer.answeredBy } : null;
}

async function hearWords(turn: Turn, text: string): Promise<WhoAnswered> {
  const { need, parts } = turn;
  // One odd thing in a longer message: the AI reads all of it and says whether it is a trick.
  if (readScam(text).verdict === "doubtful") {
    turn.unknown = text;
    return "code";
  }
  const topic = asksAbout(text);
  const asks = isQuestion(text) && !asksHow(text); // "How do I renew it?" is answered by the next step
  const talk = topic ? null : smallTalk(text);
  // "ફી કેટલી છે?" holds the word for "yes", and "ok, thanks" holds "ok". Neither is an answer to the open question.
  let said = topic || text.includes("?") ? null : yesOrNo(text);
  if (talk === "thanks" && said !== "no") said = null;
  let by: WhoAnswered = "code";
  let understood = false;

  if (said && need.kind !== "service" && need.kind !== "done") {
    hearYesOrNo(turn, said, null);
    return by;
  }
  if (talk) {
    turn.say.push({ key: talk === "thanks" ? "reply.ask_more" : talk === "ai" ? "reply.am_ai" : talk === "about" ? "reply.about_me" : "reply.hello" });
    turn.onlyTalk = true;
    return by;
  }

  const { service } = turn.journey;
  const named = pickService(text);
  // A question, or a word about one of the papers, belongs to the plan they already have.
  const isPaper = named === "income_certificate" && service === "scholarship";
  // "Which scholarship is this for?" is about the plan itself, not about a line in the rules.
  const which = service === "scholarship" && named === service && asksWhich(text);
  let outside = false; // asked for something Marga does not do
  if (!service) {
    const picked = await pickAnyService(turn, text);
    // Only plain code turns a request away. When the AI thinks it is something else, the AI answers it in words,
    // so that an honest question is never called invalid.
    if (picked?.service === "another_service") {
      outside = picked.by === "code";
    } else if (picked) {
      offer(turn, picked.service);
      by = picked.by;
      understood = true;
    }
  } else if (named && !topic && !isPaper) {
    understood = true;
    // With a plan already there, "I need to apply for a scholarship" is about another one. Ask before dropping it.
    const another = named === service && turn.journey.plan && (which || (!asks && wantsToApply(text)));
    if (another && !(await parts.toDate(text))) {
      if (which) turn.say.push({ key: "reply.which_scholarship" });
      turn.wish = { kind: "new_plan" };
      return by;
    }
    if (!offer(turn, named)) return by;
  }

  const place = pickPlace(text);
  if (place) {
    hearPlace(turn, place);
    understood = true;
  }

  await refresh(turn);
  const day = await parts.toDate(text);
  const open = nextNeed(turn.journey, turn.rules, false);
  if (day && open.kind === "detail" && open.ask !== "challan_history") {
    const ask = isAboutBirth(text) ? "birth_date" : open.ask === "which_state" ? "submit_on" : open.ask;
    hearDate(turn, ask, day);
    understood = true;
  }

  if (topic && turn.journey.service) {
    turn.answer = answerRule(topic, turn.journey, turn.rules, turn.today);
    if (!turn.answer) turn.unknown = text;
  } else if (service && !which && (asks || !understood)) {
    if (!named && !topic && isOutside(text)) turn.say.push({ key: "error.invalid_request" });
    else turn.unknown = text;
  } else if (!turn.journey.service) {
    // A question or a sentence that plain code cannot place is put to the AI. "What do you need?" follows either way.
    const sentence = isQuestion(text) || text.trim().split(/\s+/).length > 2;
    if (!outside && !understood && sentence && !isScrap(text) && !isOutside(text)) turn.unknown = text;
    else {
      // Say which of the two it was, then what Marga can do.
      if (outside) turn.say.push({ key: "error.invalid_request" });
      else if (!understood && !topic) turn.say.push({ key: "reply.not_understood" });
      turn.say.push({ key: "instead.not_covered" });
    }
  }
  return by;
}

/** Takes in what the person said, tapped or showed. Gives who picked the service. */
export async function hear(turn: Turn, masked: MaskedText): Promise<WhoAnswered> {
  const { message, parts } = turn;
  if (message.from !== "button") turn.refusal = await parts.findRefusal(masked, Boolean(message.reading));
  // A trick is warned about first, whatever else it mentions. A person in danger, or asking to break the law, is not.
  const scam = message.from === "button" || message.reading ? null : readScam(masked.text);
  if (scam?.verdict === "warn" && !["need_help", "fake_paper", "bribe"].includes(turn.refusal ?? "")) {
    turn.refusal = null;
    turn.scam = { signs: scam.signs, text: masked.text };
  }
  if (turn.refusal || turn.scam) return "code"; // nothing in a refused message or document is used
  if (message.reading) hearDocument(turn, message.reading);
  else if (message.from === "button") await hearButton(turn);
  else if (masked.text.trim()) return hearWords(turn, masked.text);
  return "code";
}

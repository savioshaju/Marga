import { ageOn } from "@/lib/planner/dates";
import { answerRule } from "./answerRule";
import { newJourney, visitorId } from "./journey";
import { nextNeed, type Detail } from "./nextNeed";
import type { DocType, MaskedText, Paper, Reading, Service, WhoAnswered } from "./parts/types";
import { sayTestLimit } from "./testLimit";
import { refresh, type Turn } from "./turn";
import { asksAbout, asksHow, isAboutBirth, isQuestion, pickPlace, pickService, yesOrNo } from "./understand";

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
      start(turn, button.slice("service.".length) as Service);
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

/** Plain code picks the service. Only when it cannot, the AI may pick one from our list. */
async function pickAnyService(turn: Turn, text: string): Promise<{ service: Service; by: WhoAnswered } | null> {
  const found = pickService(text);
  if (found) return { service: found, by: "code" };
  const options: Service[] = ["scholarship", "income_certificate", "licence_renewal"];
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
  const service = options.find((option) => option === answer.text?.trim());
  return service ? { service, by: answer.answeredBy } : null;
}

async function hearWords(turn: Turn, text: string): Promise<WhoAnswered> {
  const { need, parts } = turn;
  const topic = asksAbout(text);
  const asks = isQuestion(text) && !asksHow(text); // "How do I renew it?" is answered by the next step
  const said = yesOrNo(text);
  let by: WhoAnswered = "code";
  let understood = false;

  if (said && need.kind !== "service" && need.kind !== "done") {
    hearYesOrNo(turn, said, null);
    return by;
  }

  const { service } = turn.journey;
  const named = pickService(text);
  // A question, or a word about one of the papers, belongs to the plan they already have.
  const isPaper = named === "income_certificate" && service === "scholarship";
  if (!service) {
    const picked = await pickAnyService(turn, text);
    if (picked) {
      start(turn, picked.service);
      by = picked.by;
      understood = true;
    }
  } else if (named && !topic && !isPaper) {
    understood = true;
    if (!start(turn, named)) return by;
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
  } else if (service && (asks || !understood)) {
    turn.unknown = text;
  } else if (!turn.journey.service) {
    turn.say.push({ key: "instead.not_covered" });
  }
  return by;
}

/** Takes in what the person said, tapped or showed. Gives who picked the service. */
export async function hear(turn: Turn, masked: MaskedText): Promise<WhoAnswered> {
  const { message, parts } = turn;
  if (message.from !== "button") turn.refusal = await parts.findRefusal(masked);
  if (turn.refusal) return "code"; // nothing in a refused message or document is used
  if (message.reading) hearDocument(turn, message.reading);
  else if (message.from === "button") await hearButton(turn);
  else if (masked.text.trim()) return hearWords(turn, masked.text);
  return "code";
}

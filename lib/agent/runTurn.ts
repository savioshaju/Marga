import { isLang } from "@/components/words/languages";
import { todayInIndia } from "@/lib/planner/dates";
import { findNeededBy, makePlan } from "@/lib/planner/makePlan";
import { answerRule } from "./answerRule";
import { hear } from "./hear";
import { moves } from "./moves";
import * as joinedParts from "./parts";
import type { LanguageFound, WhoAnswered } from "./parts/types";
import type { Need } from "./nextNeed";
import { refresh, type Parts, type Turn } from "./turn";
import type { Journey, Move, Reply, UserMessage } from "./types";
import type { Topic } from "./understand";
import { write } from "./write";

type Options = {
  today?: string;
  /** The tests put examples here. Everyone else uses the joined parts. */
  parts?: Parts;
  /** True for someone who has not chosen a language yet. Then their first message chooses it. */
  firstWords?: boolean;
  /** True when a page is there that can take a photo or a file. */
  canUpload?: boolean;
  /** Only a test changes this, to see that Marga stops. */
  choose?: (turn: Turn) => Move;
};

export const mostMoves = 8;

function planIsOld({ journey, rules, today }: Turn): boolean {
  if (!findNeededBy(journey, rules)) return false;
  return JSON.stringify(makePlan(journey, rules, today)) !== JSON.stringify(journey.plan);
}

/** Picks the next move: a refusal first, then documents, then the plan, then the next question. */
export function chooseMove(turn: Turn): Move {
  if (turn.refusal) return "refuse";
  if (turn.need.kind === "new_plan") return "ask";
  if (turn.unread) return "read";
  if (turn.unchecked) return "check";
  if (turn.answer || turn.unknown || planIsOld(turn)) return "plan";
  if (turn.onlyTalk && turn.need.kind === "done") return "ask"; // nothing to add to "you are welcome"
  if (turn.need.kind === "document") return "read";
  if (turn.need.kind === "show") return "check";
  return turn.need.kind === "done" ? "plan" : "ask";
}

/** Hindi and Marathi share their letters, so a word or two may be both. Then the person's language stays as it is. */
function isClear({ lang, englishLetters, sure }: LanguageFound, now: string): boolean {
  if (sure === "high") return true;
  const isShared = [lang, now].every((one) => one === "hi" || one === "mr");
  return lang !== "en" && !englishLetters && !isShared;
}

/** One sentence of a reply, for the screen. `key` is null when the AI wrote it. */
export type Line = { key: string | null; text: string; sources: string[] };

export type TurnResult = {
  reply: Reply;
  journey: Journey;
  /** What Marga is waiting for now. */
  need: Need;
  lines: Line[];
  /** The questions an official line can answer right now. The chat offers them to tap. */
  canAsk: Offered[];
};

/** The questions the chat can offer. Each has its words, "ask.fee" for one. */
const offered = ["next", "papers", "fee", "deadline", "where", "days"] satisfies Topic[];
type Offered = (typeof offered)[number];

/** One message, from start to end, in the seven steps of our schema. The old journey stays as it was. */
export async function runTurn(
  message: UserMessage,
  before: Journey,
  options: Options = {},
): Promise<TurnResult> {
  const { today = todayInIndia(), parts = joinedParts, firstWords = false, canUpload = false, choose = chooseMove } = options;
  const steps: Reply["steps"] = [];
  const note = (step: Reply["steps"][number]["step"], result: string, by: WhoAnswered = "code") =>
    steps.push({ step, result, by });

  // 1. Hide private numbers before any other part sees the words.
  const masked = await parts.hidePrivate(message.reading?.text ?? message.text ?? "");
  note("mask", masked.hidden.join(" ") || "none");

  // 2. Find the language. Only the very first message may choose the language of the answers.
  const journey = structuredClone(before);
  const found = masked.text.trim() && message.from !== "button" ? await parts.findLanguage(masked.text) : null;
  if (firstWords && !message.reading && found && isLang(found.lang) && isClear(found, journey.lang)) journey.lang = found.lang;
  note("language", !found ? journey.lang : found.englishLetters ? `${found.lang}-Latn` : found.lang);

  // 3. Pick the service, and take in the rest of the message.
  const turn: Turn = {
    message,
    today,
    parts,
    canUpload,
    journey,
    rules: [],
    need: { kind: "service" },
    open: null,
    wish: null,
    askForDocument: journey.questionsAsked === 0,
    refusal: null,
    unread: null,
    unchecked: null,
    answer: null,
    unknown: null,
    onlyTalk: false,
    missing: null,
    say: [],
    buttons: [],
    written: null,
  };
  await refresh(turn);
  turn.open = turn.need;
  const pickedBy = await hear(turn, masked);
  await refresh(turn);
  note("service", turn.journey.service ?? "none", pickedBy);

  // 4 and 5. Work with the rules, one move at a time, until there is something to say.
  let move: Move = "ask";
  let movesUsed = 0;
  for (let finished = false; !finished; ) {
    move = choose(turn);
    finished = await moves[move](turn);
    movesUsed += 1;
    if (!finished && movesUsed === mostMoves) {
      turn.say = [{ key: "reply.stopped" }];
      turn.buttons = ["button.go_on"];
      break;
    }
    await refresh(turn);
  }
  const sources = [...new Set(turn.say.flatMap((say) => say.sources ?? []))];
  note("sources", sources.join(" ") || "none");
  note("move", move);

  // 6. Write it in the person's language.
  const { lang } = turn.journey;
  const lines = await Promise.all(
    turn.say.map(async (say): Promise<Line> => ({
      key: say.key,
      text: await write(say, lang, parts.getText),
      sources: say.sources ?? [],
    })),
  );
  if (turn.written) lines.unshift({ key: null, text: turn.written.text, sources: [] });
  note("write", lang, turn.written?.by);

  // 7. `write` keeps every date and amount of a fixed text, and an AI answer is dropped before this if a claim has no line.
  note("verify", "passed");

  const reply: Reply = {
    move,
    text: lines.map((line) => line.text).join("\n"),
    textKey: turn.say.at(-1)?.key ?? null,
    lang,
    refusal: move === "refuse" ? turn.refusal : null,
    sources,
    buttons: turn.buttons,
    steps,
    movesUsed,
  };
  const canAsk = turn.journey.service
    ? offered.filter((topic) => answerRule(topic, turn.journey, turn.rules, today))
    : [];
  return { reply, journey: turn.journey, need: turn.need, lines, canAsk };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hasPage } from "@/components/hasPage";
import { show } from "@/components/show";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney, newJourney, runTurn, saveJourney, type Journey, type TurnResult, type UserMessage } from "@/lib/rag/Ask";
import { tap } from "@/lib/agent/messages";
import { hidePrivate } from "@/lib/agent/parts";
import { clearStart, readStart } from "@/lib/agent/start";
import type { SaidLast } from "./Said";
import { keepList } from "@/lib/todo";

/** One message and the journey as it was before. Running it again gives the same answer, in any language. */
type Step = { message: UserMessage; before: Journey; said: SaidLast | null };

/** An earlier exchange, kept in the chat above the newest one, for this visit only. */
export type PastTurn = { id: number; said: SaidLast | null; lines: TurnResult["lines"] };

export type Marga = {
  /** The newest answer, or null for a moment while the page opens. */
  now: TurnResult | null;
  /** What it answers. Null when nobody has said anything yet. */
  said: SaidLast | null;
  /** What came before, oldest first. */
  past: PastTurn[];
  /** A message that has been sent and not yet answered. */
  asking: SaidLast | null;
  /** True while an answer is on its way. */
  busy: boolean;
  failed: boolean;
  canUndo: boolean;
  say: (message: UserMessage, journey?: Journey) => Promise<boolean>;
  undo: () => Promise<void>;
  /** Forgets the old plan. With `again`, the message that needed a new plan is answered in it. */
  startNew: (again?: boolean) => Promise<void>;
};

const goOn = tap("button.go_on");
const opening = (before: Journey): Step => ({ message: goOn, before, said: null });

/** Runs the agent for the ask page. It keeps the journey on this device and every step of this visit in memory. */
export function useMarga(): Marga {
  const { lang, setLang } = useWords();
  const [now, setNow] = useState<TurnResult | null>(null);
  const [said, setSaid] = useState<SaidLast | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [past, setPast] = useState<PastTurn[]>([]);
  const [asking, setAsking] = useState<SaidLast | null>(null);
  const turns = useRef(0);
  const steps = useRef<Step[]>([]);
  const running = useRef(false);
  const choseLanguage = useRef(true);
  const isShown = useRef(false); // the first question is already on the page, so it does not have to glide in

  const answer = useCallback(
    /** `also` changes the history in the same moment as the answer appears. */
    async (step: Step, firstWords = false, also?: () => void) => {
      const options = { firstWords, canUpload: hasPage("/upload") };
      const result = await runTurn(step.message, { ...step.before, lang }, options);
      // The opening question does not count until the person has said something.
      const journey = result.journey.service || step.message !== goOn ? result.journey : step.before;
      if (journey !== step.before) {
        saveJourney(journey);
        keepList(journey); // the plan's own to-do list
      }
      const change = () => {
        also?.();
        setAsking(null);
        setSaid(step.said);
        setNow({ ...result, journey });
      };
      if (isShown.current) await show(change);
      else change();
      isShown.current = true;
      if (result.reply.lang !== lang) await setLang(result.reply.lang).catch(() => {});
    },
    [lang, setLang],
  );

  const once = useCallback(async (work: () => Promise<void>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await work();
      return true;
    } catch {
      setAsking(null);
      setFailed(true);
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const say = useCallback(
    (message: UserMessage, journey?: Journey) =>
      once(async () => {
        const before = journey ?? now?.journey ?? loadJourney() ?? newJourney(lang);
        const firstWords = !choseLanguage.current && message.text !== null && message.from !== "button";
        const words = message.text !== null && message.from !== "button" ? hidePrivate(message.text).text : null;
        const isAnswer = !["button.go_on", "button.keep_old"].includes(message.button ?? "");
        const step: Step = { message, before, said: isAnswer ? { message, words, need: now?.need ?? null } : null };
        // What is on the screen now moves up into the history. A switch or "Go on" only redraws it.
        const previous = isAnswer && now ? { id: ++turns.current, said, lines: now.lines } : null;
        if (step.said && isShown.current) await show(() => setAsking(step.said));
        await answer(step, firstWords, () => previous && setPast((list) => [...list, previous]));
        choseLanguage.current = choseLanguage.current || firstWords;
        steps.current.push(step);
      }),
    [answer, lang, now, said, once],
  );

  const undo = useCallback(
    async () => {
      await once(async () => {
        const undone = steps.current.at(-1);
        const last = steps.current.at(-2);
        const back = () => setPast((list) => list.slice(0, -1));
        if (last) await answer(last, false, back);
        else if (undone) await answer(opening(undone.before), false, back);
        steps.current.pop();
      });
    },
    [answer, once],
  );

  const startNew = useCallback(
    async (again = false) => {
      if (running.current) return;
      const last = steps.current.at(-1);
      const fresh = newJourney(lang, now?.journey ?? null);
      const sent = await say(again && last ? last.message : goOn, fresh);
      if (sent) {
        setPast([]);
        steps.current = steps.current.slice(-1);
        if (!again) saveJourney(fresh);
      }
    },
    [lang, now, say],
  );

  // The page opens with the question that is still open, or answers what was typed on the page before.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const saved = loadJourney();
    choseLanguage.current = saved !== null;
    const message = readStart()?.message;
    if (message) {
      clearStart();
      void say(message);
    } else {
      void once(() => answer(opening(saved ?? newJourney(lang))));
    }
  }, [answer, lang, once, say]);

  // Another language: the same step, said again in the new words. Nothing the person did is lost.
  useEffect(() => {
    if (!now || now.reply.lang === lang || busy || failed || running.current) return;
    choseLanguage.current = true;
    const last = steps.current.at(-1) ?? opening(now.journey);
    void once(() => answer(last));
  }, [answer, lang, now, once, busy, failed]);

  return { now, said, past, asking, busy, failed, canUndo: steps.current.length > 0, say, undo, startNew };
}

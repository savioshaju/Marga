"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { hasPage } from "@/components/hasPage";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney, newJourney, runTurn, saveJourney, type Journey, type TurnResult, type UserMessage } from "@/lib/agent";
import { tap } from "@/lib/agent/messages";
import { clearStart, readStart } from "@/lib/agent/start";

/** One message and the journey as it was before. Running it again gives the same answer, in any language. */
type Step = { message: UserMessage; before: Journey };

export type Marga = {
  /** The newest answer, or null for a moment while the page opens. */
  now: TurnResult | null;
  /** True while an answer is on its way. */
  busy: boolean;
  failed: boolean;
  canUndo: boolean;
  say: (message: UserMessage, journey?: Journey) => Promise<void>;
  undo: () => Promise<void>;
  /** Forgets the old plan. With `again`, the message that needed a new plan is answered in it. */
  startNew: (again?: boolean) => Promise<void>;
};

const goOn = tap("button.go_on");

/** Lets papers glide to their new place in the plan. Without that, the new answer simply appears. */
function show(change: () => void): void {
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.startViewTransition(() => flushSync(change));
  } else {
    change();
  }
}

/** Runs the agent for the ask page. It keeps the journey on this device and every step of this visit in memory. */
export function useMarga(): Marga {
  const { lang, setLang } = useWords();
  const [now, setNow] = useState<TurnResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const steps = useRef<Step[]>([]);
  const running = useRef(false);
  const choseLanguage = useRef(true);

  const answer = useCallback(
    async (step: Step, firstWords = false) => {
      const result = await runTurn(step.message, { ...step.before, lang }, { firstWords, canUpload: hasPage("/upload") });
      // The opening question does not count until the person has said something.
      const journey = result.journey.service || step.message !== goOn ? result.journey : step.before;
      if (journey !== step.before) saveJourney(journey);
      show(() => setNow({ ...result, journey }));
      if (result.reply.lang !== lang) await setLang(result.reply.lang).catch(() => {});
    },
    [lang, setLang],
  );

  const once = useCallback(async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await work();
    } catch {
      setFailed(true);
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
        const step = { message, before };
        await answer(step, firstWords);
        choseLanguage.current = choseLanguage.current || firstWords;
        steps.current.push(step);
      }),
    [answer, lang, now, once],
  );

  const undo = useCallback(
    () =>
      once(async () => {
        const undone = steps.current.pop();
        const last = steps.current.at(-1);
        if (last) await answer(last);
        else if (undone) await answer({ message: goOn, before: undone.before });
      }),
    [answer, once],
  );

  const startNew = useCallback(
    async (again = false) => {
      const last = steps.current.at(-1);
      const fresh = newJourney(lang, now?.journey ?? null);
      steps.current = [];
      saveJourney(fresh);
      await say(again && last ? last.message : goOn, fresh);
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
      void once(() => answer({ message: goOn, before: saved ?? newJourney(lang) }));
    }
  }, [answer, lang, once, say]);

  // Another language: the same step, said again in the new words. Nothing the person did is lost.
  useEffect(() => {
    if (!now || now.reply.lang === lang || running.current) return;
    choseLanguage.current = true;
    const last = steps.current.at(-1) ?? { message: goOn, before: now.journey };
    void once(() => answer(last));
  }, [answer, lang, now, once]);

  return { now, busy, failed, canUndo: steps.current.length > 0, say, undo, startNew };
}

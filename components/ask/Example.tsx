"use client";

import { useEffect, useMemo, useState } from "react";
import { useWords } from "@/components/words/WordsProvider";
import type { TextKey } from "@/components/words/files";
import s from "./Ask.module.css";

const examples: TextKey[] = ["example.licence_renewal", "example.scholarship", "example.income_certificate"];

/** Whole letters. An Indian letter can be several characters, and half of one looks broken. */
const lettersOf = (text: string, lang: string) =>
  "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter(lang, { granularity: "grapheme" }).segment(text), ({ segment }) => segment)
    : [text];

/**
 * Shows in the empty box what someone could ask, as if a person types it. After one round the first example stays.
 * It is paused while someone writes, so that nothing moves beside their own words.
 */
export function Example({ paused }: { paused: boolean }) {
  const { t, lang } = useWords();
  const [{ round, typed }, setStep] = useState({ round: 0, typed: 0 });
  const text = t(examples[round % examples.length]);
  const letters = useMemo(() => lettersOf(text, lang), [text, lang]);
  const isDone = typed >= letters.length;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep({ round: 0, typed: Infinity });
      return;
    }
    if (paused || (isDone && round === examples.length)) return;
    const next = setTimeout(
      () => setStep(isDone ? { round: round + 1, typed: 0 } : { round, typed: typed + 1 }),
      isDone ? 2200 : typed === 0 ? 300 : 35,
    );
    return () => clearTimeout(next);
  }, [round, typed, isDone, paused]);

  return (
    <>
      <span className={s.example} aria-hidden="true">
        {letters.slice(0, typed).join("")}
        {!(isDone && round === examples.length) && <i />}
        <span>{letters.slice(typed).join("")}</span>
      </span>
      {/* The box is always as high as the longest example needs, so it never jumps. */}
      {examples.map((example) => (
        <span key={example} className={s.example} aria-hidden="true">
          <span>{t(example)}</span>
        </span>
      ))}
    </>
  );
}

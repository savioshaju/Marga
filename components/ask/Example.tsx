"use client";

import { useEffect, useState } from "react";
import { useWords } from "@/components/words/WordsProvider";
import type { TextKey } from "@/components/words/files";
import s from "./Ask.module.css";

/** Each example is said by the person who stands behind the box at that moment, see Village. */
const examples: TextKey[] = ["example.licence_renewal", "example.scholarship", "example.income_certificate"];

/** Whole letters. An Indian letter can be several characters, and half of one looks broken. */
const lettersOf = (text: string, lang: string) =>
  Array.from(new Intl.Segmenter(lang, { granularity: "grapheme" }).segment(text), ({ segment }) => segment);

type Props = {
  /** Counts the examples. After one round the first one stays. */
  round: number;
  onNext: () => void;
  /** True while someone writes, so that nothing moves beside their own words. */
  paused: boolean;
};

/** Shows in the empty box what someone could ask, as if a person types it. */
export function Example({ round, onNext, paused }: Props) {
  const { t, lang } = useWords();
  const [typed, setTyped] = useState(0);
  const letters = lettersOf(t(examples[round % examples.length]), lang);
  const isDone = typed >= letters.length;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(Infinity);
      return;
    }
    if (paused || (isDone && round >= examples.length)) return;
    const next = setTimeout(
      () => {
        setTyped(isDone ? 0 : typed + 1);
        if (isDone) onNext();
      },
      isDone ? 2400 : typed === 0 ? 900 : 45,
    );
    return () => clearTimeout(next);
  }, [typed, isDone, round, paused, onNext]);

  return (
    <>
      <span className={s.example} aria-hidden="true">
        {letters.slice(0, typed).join("")}
        <i />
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

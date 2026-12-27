"use client";

import { useEffect, useState } from "react";
import { languages, type Lang } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import s from "./Scene.module.css";

/** What she asks, in every language Marga answers in. */
const questions: Record<Lang, string> = {
  en: "What is this?",
  hi: "यह क्या है?",
  ta: "இது என்ன?",
  te: "ఇది ఏమిటి?",
  kn: "ಇದು ಏನು?",
  ml: "ഇത് എന്താണ്?",
  bn: "এটা কী?",
  mr: "हे काय आहे?",
  gu: "આ શું છે?",
  or: "ଏହା କ’ଣ?",
  pa: "ਇਹ ਕੀ ਹੈ?",
};

type Props = {
  /** The language someone is pointing at in the row below. She asks in that one. */
  pointedAt: Lang | null;
};

/** Even turns show her voice, odd turns her words. She starts in the reader's language and goes through all ten. */
export function Bubble({ pointedAt }: Props) {
  const { lang } = useWords();
  const wanted = pointedAt ?? lang;
  const [turn, setTurn] = useState(0);
  const [last, setLast] = useState(wanted);

  if (last !== wanted) {
    setLast(wanted);
    setTurn(1); // her words in the new language come at once
  }

  useEffect(() => {
    // Someone who asked their device for less movement sees the words and nothing else.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTurn(1);
      return;
    }
    const timer = setTimeout(() => setTurn(turn + 1), turn % 2 === 0 ? 1100 : 1700);
    return () => clearTimeout(timer);
  }, [turn, wanted]);

  const start = languages.findIndex((language) => language.code === lang);
  const asked = pointedAt ?? languages[(start + Math.floor(turn / 2)) % languages.length].code;

  return (
    <div className={s.bubble}>
      <svg viewBox="0 0 200 142" aria-hidden="true" focusable="false">
        <path d="M100 4c54 0 96 25 96 57 0 21-18 39-46 49l31 30-58-21c-7 .7-15 1-23 1C46 120 4 94 4 61S46 4 100 4z" />
      </svg>
      {turn % 2 === 0 ? (
        <span className={s.voice}>
          {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
            <i key={bar} />
          ))}
        </span>
      ) : (
        <span key={asked} className={`${s.question} scripts`} lang={asked}>
          {questions[asked]}
        </span>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { Lang } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import s from "./Hero.module.css";

/** "In your language", passing by in five scripts before the page settles. */
const passing: [Lang, string][] = [
  ["hi", "आपकी भाषा में"],
  ["ta", "உங்கள் மொழியில்"],
  ["bn", "আপনার ভাষায়"],
  ["te", "మీ భాషలో"],
  ["ml", "നിങ്ങളുടെ ഭാഷയിൽ"],
];

/** Splits a sentence around one phrase, wherever that phrase stands in this language. */
function around(sentence: string, phrase: string): [string, string] {
  const at = sentence.indexOf(phrase);
  return at < 0 ? [sentence, ""] : [sentence.slice(0, at), sentence.slice(at + phrase.length)];
}

export function Headline() {
  const { t, lang } = useWords();
  const [opening, setOpening] = useState(true);
  const title = t("page.landing_title");
  const phrase = t("page.landing_title_teal");
  const word = t("page.landing_title_word");
  const [before, after] = around(title, phrase);
  const [start, end] = around(phrase, word);

  // The opening is for a first visit in English. Coming back to English later should not replay it.
  useEffect(() => {
    if (lang !== "en") setOpening(false);
  }, [lang]);

  return (
    <h1 id="hero-title" className={s.title} data-read={title} data-opening={opening && lang === "en"}>
      {before}
      <span className={s.teal}>
        <span className={s.phrase}>
          {start}
          <span className={s.word}>
            {word}
            <svg viewBox="0 0 300 26" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <path pathLength="1" d="M7 17C70 8 190 5 293 10" />
            </svg>
          </span>
          {end}
        </span>
        {opening && lang === "en" && (
          <span className={`${s.passing} scripts`} aria-hidden="true">
            {passing.map(([code, words], i) => (
              <span
                key={code}
                lang={code}
                style={{ "--i": i } as CSSProperties}
                onAnimationEnd={i === passing.length - 1 ? () => setOpening(false) : undefined}
              >
                {words}
              </span>
            ))}
          </span>
        )}
      </span>
      {after}
    </h1>
  );
}

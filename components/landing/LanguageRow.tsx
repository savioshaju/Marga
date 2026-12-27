"use client";

import { useState } from "react";
import { fetchLanguage } from "@/components/words/files";
import { languages, type Lang } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import s from "./LanguageRow.module.css";

/**
 * Ten languages in their own scripts, always in view.
 * Someone who cannot read this page can still find the one word on it that is theirs.
 */
export function LanguageRow({ onPoint }: { onPoint: (lang: Lang | null) => void }) {
  const { lang, setLang, t } = useWords();
  const [failed, setFailed] = useState(false);

  // Fetch the words as soon as someone points at a language, so the page changes at once when they choose it.
  function point(code: Lang) {
    onPoint(code);
    fetchLanguage(code).catch(() => {});
  }

  return (
    <section className={s.band} aria-label={t("question.language")}>
      <ul className={`${s.row} scripts`}>
        {languages.map(({ code, ownName }) => (
          <li key={code}>
            <button
              type="button"
              lang={code}
              aria-pressed={code === lang}
              onPointerEnter={() => point(code)}
              onPointerLeave={() => onPoint(null)}
              onFocus={() => point(code)}
              onBlur={() => onPoint(null)}
              onClick={() => setLang(code).then(() => setFailed(false), () => setFailed(true))}
            >
              <span>{ownName}</span>
            </button>
          </li>
        ))}
      </ul>
      {failed && (
        <p className="field-error" role="alert">
          {t("error.language_failed")}
        </p>
      )}
    </section>
  );
}

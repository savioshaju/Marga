"use client";

import { useId, useState } from "react";
import { Icon } from "./Icon";
import { usePanel } from "./usePanel";
import { fetchLanguage } from "./words/files";
import { languages, type Lang } from "./words/languages";
import { useWords } from "./words/WordsProvider";
import s from "./Header.module.css";

/** The current language, and a list of all ten in their own scripts. */
export function LanguagePicker() {
  const { lang, setLang, t } = useWords();
  const { open, setOpen, box, opener } = usePanel();
  const [failed, setFailed] = useState(false);
  const title = useId();
  const current = languages.find((language) => language.code === lang)!;
  const preload = (code: Lang) => void fetchLanguage(code).catch(() => {});

  async function choose(code: Lang) {
    try {
      await setLang(code);
      setFailed(false);
      setOpen(false);
      opener.current?.focus();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div ref={box} className={s.picker}>
      <button ref={opener} type="button" className="btn scripts" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="globe" />
        <span className={s.current}>
          {current.ownName}
          <Icon name="down" className={s.arrow} />
        </span>
      </button>
      {open && (
        <div className={s.panel} role="group" aria-labelledby={title}>
          <p id={title} className={s.panelTitle}>
            {t("question.language")}
          </p>
          <ul className={s.languages}>
            {languages.map(({ code, ownName, review }) => (
              <li key={code}>
                <button
                  type="button"
                  className="scripts"
                  aria-pressed={code === lang}
                  onPointerEnter={() => preload(code)}
                  onFocus={() => preload(code)}
                  onClick={() => choose(code)}
                >
                  <span lang={code}>{ownName}</span>
                  {review === "beta" && <small>{t("label.beta")}</small>}
                  {code === lang && <Icon name="check" />}
                </button>
              </li>
            ))}
          </ul>
          {failed && (
            <p className="field-error" role="alert">
              {t("error.language_failed")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

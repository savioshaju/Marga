"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { loadJourney, newJourney, saveJourney } from "@/lib/agent/journey";
import { fetchLanguage, textFrom, type LanguageFile, type TextKey } from "./files";
import { languageCookie, type Lang } from "./languages";

type Words = {
  lang: Lang;
  t: (key: TextKey, values?: Record<string, string>) => string;
  /** Changes every word on the page and remembers the choice. Fails if the language cannot be fetched. */
  setLang: (lang: Lang) => Promise<void>;
};

const WordsContext = createContext<Words | null>(null);

export function useWords(): Words {
  const words = useContext(WordsContext);
  if (!words) throw new Error("useWords needs WordsProvider, which app/layout.tsx puts around every page");
  return words;
}

/** The journey keeps the choice for the app, the cookie keeps it for the server. */
function remember(lang: Lang) {
  document.cookie = `${languageCookie}=${lang}; path=/; max-age=31536000; samesite=lax`;
  saveJourney({ ...(loadJourney() ?? newJourney(lang)), lang });
}

/** `first` is the language file the server has already used for this page. */
export function WordsProvider({ first, children }: { first: LanguageFile; children: ReactNode }) {
  const [file, setFile] = useState(first);

  const setLang = useCallback(async (lang: Lang) => {
    const found = await fetchLanguage(lang);
    const show = () => {
      document.documentElement.lang = lang;
      flushSync(() => setFile(found));
    };
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.startViewTransition(show).ready.catch(() => {}); // given up when another change comes first
    } else {
      show();
    }
    remember(lang);
  }, []);

  // If the saved journey is in another language than the server guessed, the journey wins.
  useEffect(() => {
    const saved = loadJourney()?.lang;
    if (saved && saved !== first.lang) setLang(saved).catch(() => {});
  }, [first.lang, setLang]);

  const words = useMemo<Words>(
    () => ({ lang: file.lang, t: (key, values) => textFrom(file, key, values), setLang }),
    [file, setLang],
  );

  return <WordsContext value={words}>{children}</WordsContext>;
}

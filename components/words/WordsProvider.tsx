"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { show } from "@/components/show";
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
  const request = useRef(0);

  const setLang = useCallback(async (lang: Lang) => {
    const choice = ++request.current;
    if (document.documentElement.lang === lang) {
      remember(lang);
      return;
    }
    const found = await fetchLanguage(lang);
    // A slower language download must never replace a later selection.
    if (choice !== request.current) return;
    await show(() => {
      if (choice !== request.current) return;
      document.documentElement.lang = lang;
      document.documentElement.dir = "ltr"; // All ten supported scripts read from left to right.
      remember(lang);
      setFile(found);
    });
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

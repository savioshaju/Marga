"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getText, isLang, locales, type Lang } from "../lib/language";

const LanguageContext = createContext<{
  lang: Lang;
  setLang: (lang: Lang) => void;
  size: number;
  setSize: (size: number) => void;
} | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [size, setSize] = useState(100);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = new URLSearchParams(location.search).get("lang") ?? localStorage.getItem("marga.language");
      if (isLang(saved)) setLang(saved);
      const value = Number(localStorage.getItem("marga.textSize"));
      if ([100, 125, 150].includes(value)) setSize(value);
    } catch { /* Preferences also work without storage. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.lang = locales[lang];
    root.dir = "ltr";
    root.style.fontSize = size + "%";
    document.title = "Marga · " + getText("label.title", lang);
    try {
      localStorage.setItem("marga.language", lang);
      localStorage.setItem("marga.textSize", String(size));
    } catch { /* Private browsing may block persistence. */ }
  }, [lang, size, ready]);

  return <LanguageContext.Provider value={{lang, setLang, size, setSize}}>
    {children}
  </LanguageContext.Provider>;
}

export function useLanguage() {
  const state = useContext(LanguageContext);
  if (!state) throw new Error("LanguageProvider is missing");
  return { ...state, t: (key: Parameters<typeof getText>[0], values?: Record<string, string>) =>
    getText(key, state.lang, values) };
}

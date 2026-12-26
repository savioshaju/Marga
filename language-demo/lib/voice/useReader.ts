"use client";

import { useEffect, useRef, useState } from "react";
import { createMithiReader, mithiVoices, type Playback } from "./index";
import type { Lang } from "../language";

export function useReader(lang: Lang) {
  const reader = useRef<ReturnType<typeof createMithiReader> | null>(null);
  const [state, report] = useState<Playback>("idle");
  const [speaker, select] = useState("charvi");
  const [rate, changeRate] = useState(1);
  const available = mithiVoices(lang);
  const voice = available.find(v => v.speaker === speaker) ?? available[0];

  useEffect(() => {
    const player = createMithiReader(report);
    reader.current = player;
    const stop = () => player.stop();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      player.dispose();
      reader.current = null;
    };
  }, []);

  useEffect(() => { reader.current?.stop(); }, [lang]);

  function stop() {
    reader.current?.stop();
  }

  return {
    state, available, voice, rate, stop,
    clearReplay: () => reader.current?.clearReplay(),
    active: state === "starting" || state === "playing" || state === "paused",
    prepare: () => reader.current?.prepare(),
    play: (text: string, textLang: Lang = lang) =>
      reader.current?.speak(text, { ...voice, lang: textLang }, rate),
    toggle: () => reader.current?.toggle(),
    setRate: (value: number) => { stop(); changeRate(value); },
    setSelected: (value: string) => { stop(); select(value); },
  };
}

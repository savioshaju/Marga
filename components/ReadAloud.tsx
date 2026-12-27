"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import type { TextKey } from "./words/files";
import { useWords } from "./words/WordsProvider";
import s from "./Header.module.css";

type Part = { element: HTMLElement; text: string };
type State = "idle" | "reading" | "paused";

const press: Record<State, { icon: IconName; label: TextKey }> = {
  idle: { icon: "speaker", label: "button.read_aloud" },
  reading: { icon: "pause", label: "button.pause" },
  paused: { icon: "play", label: "button.resume" },
};

const regions: Record<string, string> = { en: "en-IN" };
const speechCode = (lang: string) => regions[lang] ?? `${lang}-IN`;

/** `data-read` alone reads the words on screen. React writes it as "true". */
function wordsOf(element: HTMLElement): string {
  const other = element.dataset.read;
  return other && other !== "true" ? other : element.innerText;
}

/** Some phone voices stop after about 15 seconds, so nothing longer than a sentence is spoken at once. */
function sentencesOf(text: string): string[] {
  return (text.match(/[^.!?।\n]+[.!?।]*/g) ?? []).map((sentence) => sentence.trim()).filter(Boolean);
}

const collect = (root: ParentNode): Part[] =>
  [...root.querySelectorAll<HTMLElement>("[data-read]")]
    .filter((element) => element.getClientRects().length > 0)
    .flatMap((element) => sentencesOf(wordsOf(element)).map((text) => ({ element, text })));

const readEvent = "marga:read";

/** Reads only one part of the page. Used for the answer to a question that was spoken. */
export function readNow(root: HTMLElement): void {
  window.dispatchEvent(new CustomEvent(readEvent, { detail: root }));
}

/** Browsers load their voices late, so wait a moment for the list. */
async function findVoice(lang: string): Promise<{ known: boolean; voice: SpeechSynthesisVoice | null }> {
  let voices = speechSynthesis.getVoices();
  if (voices.length === 0) {
    await new Promise<void>((done) => {
      speechSynthesis.addEventListener("voiceschanged", () => done(), { once: true });
      setTimeout(done, 700);
    });
    voices = speechSynthesis.getVoices();
  }
  const code = (voice: SpeechSynthesisVoice) => voice.lang.replace("_", "-").toLowerCase();
  const exact = voices.find((voice) => code(voice) === speechCode(lang).toLowerCase());
  return { known: voices.length > 0, voice: exact ?? voices.find((voice) => code(voice).startsWith(lang)) ?? null };
}

/**
 * Reads the page aloud, one sentence at a time, and lights up the part it belongs to.
 * To have something read, put `data-read` on it. Give the attribute a value to say other words than the ones shown.
 * It uses the browser's own voice until `speak` from lib/voice is in.
 */
export function ReadAloud() {
  const { lang, t } = useWords();
  const path = usePathname();
  const [state, setState] = useState<State>("idle");
  const [failed, setFailed] = useState(false);
  const parts = useRef<Part[]>([]);
  const at = useRef(0);
  const opener = useRef<HTMLButtonElement>(null);
  const asked = useRef(false); // false when Marga reads by itself, and then a missing voice is no news
  const run = useRef(0); // each start, pause or stop gets a new number, so an old voice cannot carry on

  const quiet = useCallback(() => {
    run.current += 1;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }, []);

  const stop = useCallback(() => {
    quiet();
    parts.current.forEach(({ element }) => element.removeAttribute("data-reading"));
    parts.current = [];
    setState("idle");
  }, [quiet]);

  // A new page or a new language makes the old reading wrong.
  useEffect(() => stop, [path, lang, stop]);

  useEffect(() => {
    if (state === "idle") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") stop();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [state, stop]);

  async function play() {
    const mine = ++run.current;
    setState("reading");
    const { known, voice } = await findVoice(lang);
    if (mine !== run.current) return;
    if (known && !voice) return fail();

    const next = () => {
      if (mine !== run.current) return;
      const part = parts.current[at.current];
      parts.current.forEach(({ element }) => element.toggleAttribute("data-reading", element === part?.element));
      if (!part) return stop();
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      part.element.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });

      const words = new SpeechSynthesisUtterance(part.text);
      words.lang = voice?.lang ?? speechCode(lang);
      words.voice = voice;
      words.rate = 0.92;
      words.onend = () => {
        if (mine !== run.current) return;
        at.current += 1;
        next();
      };
      words.onerror = () => {
        if (mine === run.current) fail();
      };
      speechSynthesis.speak(words);
    };
    next();
  }

  function fail() {
    stop();
    setFailed(asked.current);
  }

  // The note has been read by then, and it must not stay in the way.
  useEffect(() => {
    if (!failed) return;
    const later = setTimeout(() => setFailed(false), 8000);
    return () => clearTimeout(later);
  }, [failed]);

  function toggle() {
    setFailed(false);
    asked.current = true;
    if (!("speechSynthesis" in window)) return fail();
    if (state === "reading") {
      quiet();
      setState("paused");
      return;
    }
    if (state === "idle") {
      at.current = 0;
      parts.current = collect(document);
    }
    void play();
  }

  const readPart = useRef((_root: HTMLElement) => {});
  readPart.current = (root) => {
    if (!("speechSynthesis" in window)) return;
    stop();
    asked.current = false;
    at.current = 0;
    parts.current = collect(root);
    void play();
  };
  useEffect(() => {
    const onRead = (event: Event) => readPart.current((event as CustomEvent<HTMLElement>).detail);
    window.addEventListener(readEvent, onRead);
    return () => window.removeEventListener(readEvent, onRead);
  }, []);

  const { icon, label } = press[state];

  return (
    <div className={s.reader}>
      <button ref={opener} type="button" className="btn" onClick={toggle}>
        <Icon name={icon} />
        <span>{t(label)}</span>
      </button>
      {/* The page scrolls while it is read, so these two stay at the bottom of the screen. */}
      {state !== "idle" &&
        createPortal(
          <div className={s.player} role="group" aria-label={t("button.read_aloud")}>
            <Button kind="primary" icon={icon} onClick={toggle}>
              {t(label)}
            </Button>
            <Button
              icon="stop"
              onClick={() => {
                stop();
                opener.current?.focus({ preventScroll: true });
              }}
            >
              {t("button.stop")}
            </Button>
          </div>,
          document.body,
        )}
      <p className={s.note} role="status">
        {failed && t("error.no_voice")}
      </p>
    </div>
  );
}

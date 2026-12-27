"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { askAi } from "@/lib/ai";
import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { Icon } from "@/components/Icon";
import { SourceCards as Official } from "@/components/plan/SourceCards";
import { isLang, languages, type Lang } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import { getText } from "@/language-demo/lib/language";

const SPEECH_LANG_KEY = "marga.speechLang";
type TtsState = "idle" | "reading" | "paused";

async function speakInLanguage(
  root: HTMLElement,
  speechLang: Lang,
  uiLang: Lang,
  onState: (state: TtsState) => void
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-no-tts]").forEach((el) => el.remove());
  const rawText = (clone.innerText || clone.textContent || "").replace(/\s+/g, " ").trim();
  if (!rawText) return;

  onState("reading");
  let textToSpeak = rawText;
  if (speechLang !== uiLang) {
    try {
      const res = await askAi({
        job: "translate",
        lang: speechLang,
        text: rawText.slice(0, 1500),
        options: [],
        rules: [],
        image: null,
        visitorId: "speech-translate",
      });
      if (res.text?.trim()) textToSpeak = res.text.trim();
    } catch {
      // Fall back to original text if translation is unavailable
    }
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(textToSpeak);
  utterance.lang = speechLang === "en" ? "en-IN" : `${speechLang}-IN`;
  const voices = window.speechSynthesis.getVoices();
  const match =
    voices.find((v) => v.lang.replace("_", "-").toLowerCase() === utterance.lang.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(speechLang));
  if (match) utterance.voice = match;
  utterance.onend = () => onState("idle");
  utterance.onerror = () => onState("idle");
  window.speechSynthesis.speak(utterance);
}

export function SourceCards(props: React.ComponentProps<typeof Official>) {
  return <Official {...props} />;
}

export function QuickLinks({
  className,
  target,
}: {
  className?: string;
  target?: React.RefObject<HTMLElement | null>;
}) {
  const { lang, t } = useWords();
  const [askLang, setAskLang] = useState(false);
  const [selectedLang, setSelectedLang] = useState<Lang>(isLang(lang) ? lang : "en");
  const [savePref, setSavePref] = useState(true);
  const [ttsState, setTtsState] = useState<TtsState>("idle");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (askLang && !el.open) el.showModal();
    if (!askLang && el.open) el.close();
  }, [askLang]);

  function handleReadAloudClick() {
    const el = target?.current;
    if (!el) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(SPEECH_LANG_KEY);
    } catch {
      saved = null;
    }
    if (isLang(saved)) {
      void speakInLanguage(el, saved, isLang(lang) ? lang : "en", setTtsState);
      return;
    }
    setSelectedLang(isLang(lang) ? lang : "en");
    setAskLang(true);
  }

  function handlePauseOrResume() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (ttsState === "reading") {
      window.speechSynthesis.pause();
      setTtsState("paused");
    } else if (ttsState === "paused") {
      window.speechSynthesis.resume();
      setTtsState("reading");
    }
  }

  function handleStop() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setTtsState("idle");
  }

  function confirmSpeechLang() {
    if (savePref) {
      try {
        localStorage.setItem(SPEECH_LANG_KEY, selectedLang);
      } catch {
        // ignore storage errors
      }
    }
    setAskLang(false);
    if (target?.current) {
      void speakInLanguage(target.current, selectedLang, isLang(lang) ? lang : "en", setTtsState);
    }
  }

  return (
    <>
      <nav className={className} aria-label={getText("page.ask_title", lang)}>
        {hasPage("/test/sources") && (
          <a href={"/test/sources?lang=" + lang}>
            <Icon name="shield" />
            <span>{getText("page.ask_title", lang)} · 11</span>
          </a>
        )}
        {hasPage("/form-help") && (
          <a href={"/form-help?lang=" + lang}>
            <Icon name="file" />
            <span>{getText("button.form_help", lang)}</span>
          </a>
        )}
        {target ? (
          ttsState === "idle" ? (
            <button type="button" onClick={handleReadAloudClick}>
              <Icon name="speaker" />
              <span>{getText("button.read_aloud", lang)}</span>
            </button>
          ) : (
            <>
              <button type="button" onClick={handlePauseOrResume}>
                <Icon name={ttsState === "reading" ? "pause" : "play"} />
                <span>{t(ttsState === "reading" ? "button.pause" : "button.resume")}</span>
              </button>
              <button type="button" onClick={handleStop}>
                <Icon name="stop" />
                <span>{t("button.stop")}</span>
              </button>
            </>
          )
        ) : (
          hasPage("/test/language") && (
            <a href={"/test/language?lang=" + lang}>
              <Icon name="speaker" />
              <span>{getText("button.read_aloud", lang)}</span>
            </a>
          )
        )}
      </nav>

      {askLang && (
        <dialog
          ref={dialog}
          className="dialog speech-lang-dialog"
          aria-labelledby="speech-lang-title"
          onClick={(e) => e.target === e.currentTarget && setAskLang(false)}
          onClose={() => setAskLang(false)}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
            <h2 id="speech-lang-title" style={{ fontSize: "1.25rem", margin: 0 }}>
              {getText("button.read_aloud", lang)}
            </h2>
            <button type="button" className="btn quiet" aria-label={t("button.cancel")} onClick={() => setAskLang(false)}>
              <Icon name="cross" />
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(8.5rem, 1fr))", gap: "0.5rem", marginBottom: "1rem" }}>
            {languages.map((item) => (
              <button
                key={item.code}
                type="button"
                className="btn"
                style={{
                  minHeight: "2.5rem",
                  fontSize: "0.9375rem",
                  border: selectedLang === item.code ? "2px solid var(--teal)" : "1.5px solid var(--line)",
                  background: selectedLang === item.code ? "var(--mint)" : "var(--field)",
                  color: selectedLang === item.code ? "var(--teal)" : "var(--ink)",
                }}
                onClick={() => setSelectedLang(item.code)}
              >
                {item.ownName}
              </button>
            ))}
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem", fontSize: "0.9375rem", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={savePref}
              onChange={(e) => setSavePref(e.target.checked)}
            />
            <span>Save as preference</span>
          </label>
          <div className="row actions" style={{ justifyContent: "flex-end", gap: "0.5rem" }}>
            <Button kind="secondary" onClick={() => setAskLang(false)}>
              {t("button.cancel")}
            </Button>
            <Button kind="primary" icon="speaker" onClick={confirmSpeechLang}>
              {getText("button.read_aloud", lang)}
            </Button>
          </div>
        </dialog>
      )}
    </>
  );
}

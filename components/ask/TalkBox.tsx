"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { spoken, typed } from "@/lib/agent/messages";
import { listen } from "@/lib/agent/parts";
import { clearStart, readStart } from "@/lib/agent/start";
import type { UserMessage } from "@/lib/agent/types";
import { Example } from "./Example";
import s from "./Ask.module.css";

type Props = {
  busy: boolean;
  /** Only on the opening page, where the empty box shows what someone could ask. */
  examples: { round: number; onNext: () => void } | null;
  onSay: (message: UserMessage) => void;
  onUpload: () => void;
};

/** One box for everything: type it, say it or show a paper. Spoken words land in it first, so they can be corrected. */
export function TalkBox({ busy, examples, onSay, onUpload }: Props) {
  const { t, lang } = useWords();
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const ear = useRef<ReturnType<typeof listen> | null>(null);
  const wasSpoken = useRef(false);
  const [heard, setHeard] = useState<string | null>(null); // null while the microphone is off
  const [problem, setProblem] = useState<TextKey | null>(null);
  const [writing, setWriting] = useState(false);

  const start = useCallback(async () => {
    setProblem(null);
    setHeard("");
    ear.current = listen(lang, setHeard);
    try {
      const words = await ear.current.words;
      setHeard(null);
      if (words) {
        input.current!.value = words;
        wasSpoken.current = true;
      } else if (ear.current) {
        setProblem("error.heard_nothing");
      }
    } catch (error) {
      setHeard(null);
      const reason = error instanceof Error ? error.message : "";
      setProblem(reason === "not-allowed" || reason === "service-not-allowed" ? "error.microphone_blocked" : "error.cannot_listen");
    }
    ear.current = null;
    input.current?.focus();
  }, [lang]);

  function cancel() {
    const listening = ear.current;
    ear.current = null; // so that silence is not called a problem
    listening?.cancel();
  }

  // Someone who chose Speak now on another page is already waiting for the microphone.
  useEffect(() => {
    const soon = setTimeout(() => {
      if (readStart()?.open !== "microphone") return;
      clearStart();
      void start();
    });
    return () => {
      clearTimeout(soon);
      ear.current?.cancel();
    };
  }, [start]);

  function send() {
    const words = input.current!.value.trim();
    if (!words) {
      setProblem("error.empty_question");
      input.current!.focus();
      return;
    }
    if (busy) return;
    onSay(wasSpoken.current ? spoken(words) : typed(words));
    input.current!.value = "";
    wasSpoken.current = false;
    setProblem(null);
  }

  /** Enter sends. While a keyboard is still building an Indian letter, Enter belongs to the keyboard. */
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  const listening = heard !== null;
  return (
    <div className={s.talk}>
      {listening && (
        <div className={`${s.bar} ${s.listening}`}>
          <span className={s.waves} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <p role="status">{heard || t("label.listening")}</p>
          <Button kind="quiet" onClick={cancel}>
            {t("button.cancel")}
          </Button>
          <Button kind="primary" icon="stop" onClick={() => ear.current?.stop()}>
            {t("button.stop")}
          </Button>
        </div>
      )}
      {/* The field has no name on purpose: a browser can then never put the question into the address. */}
      <form
        className={s.bar}
        data-wrong={problem === "error.empty_question"}
        hidden={listening}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <div className={s.write} data-examples={examples !== null} data-read={t("label.type_question")}>
          <textarea
            ref={input}
            id={id}
            rows={1}
            placeholder=" "
            maxLength={500}
            autoComplete="off"
            enterKeyHint="send"
            aria-invalid={problem === "error.empty_question"}
            aria-describedby={problem ? `${id}-error` : undefined}
            onInput={() => setProblem(null)}
            onFocus={() => setWriting(true)}
            onBlur={(event) => setWriting(event.target.value !== "")}
            onKeyDown={onKeyDown}
          />
          <label htmlFor={id}>{t("label.type_question")}</label>
          {examples && <Example key={lang} {...examples} paused={writing || listening} />}
        </div>
        <Button kind="quiet" icon="upload" onClick={onUpload} data-read>
          {t("button.upload")}
        </Button>
        <Button kind="quiet" icon="mic" onClick={start} data-read>
          {t("button.speak")}
        </Button>
        <button type="submit" className={`btn primary ${s.go}`} aria-label={t("button.send_question")}>
          <span>{t("button.send")}</span>
          <Icon name="send" />
        </button>
      </form>
      {problem && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {t(problem)}
        </p>
      )}
    </div>
  );
}

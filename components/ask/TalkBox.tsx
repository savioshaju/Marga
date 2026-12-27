"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { spoken, typed } from "@/lib/agent/messages";
import { listen } from "@/lib/agent/parts";
import { clearStart, readStart } from "@/lib/agent/start";
import type { UserMessage } from "@/lib/agent/types";
import s from "./Ask.module.css";

type Props = { busy: boolean; onSay: (message: UserMessage) => void };

/** Say it or type it. Spoken words land in the field first, so they can be corrected before they are sent. */
export function TalkBox({ busy, onSay }: Props) {
  const { t, lang } = useWords();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const ear = useRef<ReturnType<typeof listen> | null>(null);
  const wasSpoken = useRef(false);
  const [heard, setHeard] = useState<string | null>(null); // null while the microphone is off
  const [problem, setProblem] = useState<TextKey | null>(null);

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

  const listening = heard !== null;
  return (
    <div className={s.talk}>
      <div className={s.listening} hidden={!listening}>
        <span className={s.waves} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <p role="status">{listening && (heard || t("label.listening"))}</p>
        <div className="row actions">
          <Button kind="primary" icon="stop" onClick={() => ear.current?.stop()}>
            {t("button.stop")}
          </Button>
          <Button kind="secondary" onClick={cancel}>
            {t("button.cancel")}
          </Button>
        </div>
      </div>
      <form action={send} noValidate hidden={listening}>
        <div className={`field ${problem ? "wrong" : ""}`} data-read={t("label.type_question")}>
          <input
            ref={input}
            id={id}
            type="text"
            placeholder=" "
            maxLength={500}
            autoComplete="off"
            enterKeyHint="send"
            aria-invalid={problem === "error.empty_question"}
            aria-describedby={problem ? `${id}-error` : undefined}
            onInput={() => setProblem(null)}
          />
          <label htmlFor={id}>{t("label.type_question")}</label>
          <button type="submit" className={`btn send ${s.quietSend}`} aria-label={t("button.send_question")}>
            <Icon name="send" />
          </button>
        </div>
        <Button icon="mic" onClick={start} data-read>
          {t("button.speak")}
        </Button>
      </form>
      {problem && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {t(problem)}
        </p>
      )}
    </div>
  );
}

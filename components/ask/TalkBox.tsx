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
  /** True on the opening page, where the empty box shows what someone could ask. */
  examples: boolean;
  /** True under a conversation, where it is the slim message bar of a chat. */
  chat: boolean;
  onSay: (message: UserMessage) => Promise<boolean>;
  onUpload: () => void;
};

/** One box for everything: type it, say it or show a paper. Spoken words land in it first, so they can be corrected. */
export function TalkBox({ busy, examples, chat, onSay, onUpload }: Props) {
  const { t, lang } = useWords();
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const ear = useRef<ReturnType<typeof listen> | null>(null);
  const wasSpoken = useRef(false);
  const [heard, setHeard] = useState<string | null>(null); // null while the microphone is off
  const [problem, setProblem] = useState<TextKey | null>(null);
  // A native form submission before hydration reloads Ask and loses the question.
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const [writing, setWriting] = useState(false);

  const start = useCallback(async () => {
    if (ear.current) return;
    setProblem(null);
    setHeard("");
    let session: ReturnType<typeof listen> | null = null;
    try {
      session = listen(lang, (words) => {
        if (ear.current === session) setHeard(words);
      });
      ear.current = session;
      const words = await session.words;
      if (ear.current !== session) return;
      setHeard(null);
      if (words) {
        const field = input.current!;
        field.value = [field.value.trimEnd(), words].filter(Boolean).join(" ");
        wasSpoken.current = true;
      } else {
        setProblem("error.heard_nothing");
      }
    } catch (error) {
      if (ear.current !== session) return;
      setHeard(null);
      const reason = error instanceof Error ? error.message : "";
      setProblem(reason === "not-allowed" || reason === "service-not-allowed" ? "error.microphone_blocked" : "error.cannot_listen");
    }
    ear.current = null;
    requestAnimationFrame(() => input.current?.focus());
  }, [lang]);

  function cancel() {
    const listening = ear.current;
    ear.current = null; // so that silence is not called a problem
    listening?.cancel();
    setHeard(null);
    requestAnimationFrame(() => input.current?.focus());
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
      const session = ear.current;
      ear.current = null;
      session?.cancel();
      setHeard(null);
    };
  }, [start]);

  async function send() {
    if (busy) return;
    const field = input.current!;
    const draft = field.value;
    const words = draft.trim();
    if (!words) {
      setProblem("error.empty_question");
      input.current!.focus();
      return;
    }
    setProblem(null);
    const sent = await onSay(wasSpoken.current ? spoken(words) : typed(words));
    // A failed send leaves the draft in place. Never clear a new sentence started during the wait.
    if (sent && field.value === draft) {
      field.value = "";
      wasSpoken.current = false;
      setWriting(document.activeElement === field);
    }
  }

  /** Enter sends. While a keyboard is still building an Indian letter, Enter belongs to the keyboard. */
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send();
  }

  const listening = heard !== null;

  // Keys let the same field and buttons change places when the opening box becomes a chat's message bar.
  const write = (
    <div key="write" className={s.write} data-read={t("label.type_question")}>
      <textarea
        ref={input}
        id={id}
        rows={1}
        placeholder={chat ? t("label.type_question") : " "}
        maxLength={500}
        autoComplete="off"
        enterKeyHint="send"
        aria-invalid={problem === "error.empty_question"}
        aria-describedby={problem ? `${id}-error` : undefined}
        onInput={(event) => {
          if (!event.currentTarget.value) wasSpoken.current = false;
          setProblem(null);
        }}
        onFocus={() => setWriting(true)}
        onBlur={(event) => setWriting(event.target.value !== "")}
        onKeyDown={onKeyDown}
      />
      <label htmlFor={id}>{t("label.type_question")}</label>
      {examples && <Example key={lang} paused={writing || listening} />}
    </div>
  );
  const upload = (
    <Button key="upload" kind="quiet" icon="upload" onClick={onUpload} disabled={busy} aria-haspopup="dialog" title={t("button.upload")} data-read>
      {t("button.upload")}
    </Button>
  );
  const speak = (
    <Button key="speak" kind="quiet" icon="mic" onClick={start} disabled={busy} title={t("button.speak")} data-read>
      {t("button.speak")}
    </Button>
  );
  const submit = (
    <button key="send" type="submit" className={`btn primary ${s.go}`} disabled={!ready || busy} aria-label={t("button.send_question")}>
      <span>{t("button.send")}</span>
      <Icon name="send" />
    </button>
  );

  return (
    <div className={s.talk} data-chat={chat}>
      {listening && (
        <div className={`${s.bar} ${s.listening}`} onKeyDown={(event) => event.key === "Escape" && cancel()}>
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
          <Button kind="primary" icon="stop" autoFocus onClick={() => ear.current?.stop()}>
            {t("button.stop")}
          </Button>
        </div>
      )}
      {/* The field has no name on purpose: a browser can then never put the question into the address. */}
      <form
        className={s.bar}
        aria-busy={busy}
        data-wrong={problem === "error.empty_question"}
        hidden={listening}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {/* In a chat, Marga offers Upload under the question that needs a paper, so the bar has no button for it. */}
        {chat ? [write, speak, submit] : [write, upload, speak, submit]}
      </form>
      {busy && examples && <p className={s.thinking} role="status">{t("label.thinking")}</p>}
      {problem && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {t(problem)}
        </p>
      )}
    </div>
  );
}

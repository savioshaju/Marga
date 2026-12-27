"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import { typed } from "@/lib/agent/messages";
import { setStart } from "@/lib/agent/start";

/** One question, typed, for the homepage. It is handed to /ask inside the app and never appears in the page address. */
export function AskBox() {
  const { t } = useWords();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [empty, setEmpty] = useState(false);
  const id = useId();

  function send() {
    const question = input.current!.value.trim();
    if (!question) {
      setEmpty(true);
      input.current!.focus();
      return;
    }
    setStart({ message: typed(question) });
    router.push("/ask");
  }

  return (
    // The field has no name on purpose: a browser can then never put the question into the address.
    <form action={send} noValidate>
      <div className={`field ${empty ? "wrong" : ""}`} data-read={t("label.type_question")}>
        <input
          ref={input}
          id={id}
          type="text"
          placeholder=" "
          maxLength={500}
          autoComplete="off"
          enterKeyHint="send"
          aria-invalid={empty}
          aria-describedby={empty ? `${id}-error` : undefined}
          onInput={() => setEmpty(false)}
        />
        <label htmlFor={id}>{t("label.type_question")}</label>
        <button type="submit" className="btn primary send" aria-label={t("button.send_question")}>
          <Icon name="send" />
        </button>
      </div>
      {empty && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {t("error.empty_question")}
        </p>
      )}
    </form>
  );
}

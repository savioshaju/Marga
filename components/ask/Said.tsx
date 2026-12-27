"use client";

import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import type { Need } from "@/lib/agent/nextNeed";
import type { DocType } from "@/lib/agent/parts";
import type { UserMessage } from "@/lib/agent/types";
import s from "./Ask.module.css";

export type SaidLast = {
  message: UserMessage;
  /** Typed or spoken words, without any private number. */
  words: string | null;
  /** What Marga had asked. A bare "Yes" says nothing without it. */
  need: Need | null;
};

const otherDocuments: Partial<Record<DocType, TextKey>> = {
  scholarship_notice: "detail.title",
  other_form: "detail.form_name",
};

/** What the person said last, on their own side, as in any message app. */
export function Said({ said, onChange }: { said: SaidLast; onChange: (() => void) | null }) {
  const { t } = useWords();
  const day = useDay();
  const { message, words, need } = said;
  const nameOf = (docType: DocType) => t(otherDocuments[docType] ?? (`paper.${docType}` as TextKey));

  /** The question again, in the language of the page. */
  function question(): string | null {
    if (message.from !== "button") return null;
    const { paper } = message;
    if (paper && need?.kind === "paper" && need.paper === paper) return t("question.have_paper", { paper: nameOf(paper) });
    if (paper) return nameOf(paper);
    return need?.kind === "detail" ? t(`question.${need.ask}`) : null;
  }

  function answer(): string | null {
    if (words) return words;
    if (message.reading) return message.reading.docType === "unknown" ? t("button.upload") : nameOf(message.reading.docType);
    if (message.button === "button.send_date") return message.text && day(message.text);
    return message.button && t(message.button as TextKey);
  }

  const asked = question();
  return (
    <div className={s.said}>
      <div className={s.mine}>
        {asked && <p className={s.asked}>{asked}</p>}
        <p>
          {message.reading && <Icon name="file" />}
          <span>{answer()}</span>
        </p>
      </div>
      {onChange && (
        <Button kind="quiet" icon="undo" onClick={onChange} aria-label={t("button.change_answer")}>
          {t("button.change")}
        </Button>
      )}
    </div>
  );
}

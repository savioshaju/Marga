"use client";

import { Button } from "@/components/Button";
import { ReadingCheck } from "@/components/samples/ReadingCheck";
import { useWords } from "@/components/words/WordsProvider";
import type { Reading } from "@/lib/agent/parts";
import s from "./Ask.module.css";

type Props = {
  reading: Reading;
  /** The paper was read a second time, after "No". */
  checked?: boolean;
  onYes: () => void;
  onNo: () => void;
};

/** Nothing from a document counts before the person has said that it was read correctly. */
export function IsThisRight({ reading, checked, onYes, onNo }: Props) {
  const { t } = useWords();
  return (
    <>
      {checked && (
        <p className="note" role="status" data-read>
          {t("hint.checked_again")}
        </p>
      )}
      <div>
        <h2 tabIndex={-1} data-read>
          {t("question.is_this_right")}
        </h2>
        <p className={s.hint} data-read>
          {t("hint.is_this_right")}
        </p>
      </div>
      <ReadingCheck reading={reading} />
      <div className="row actions">
        <Button kind="primary" icon="check" onClick={onYes} data-read>
          {t("button.this_is_right")}
        </Button>
        <Button kind="secondary" icon="cross" onClick={onNo} data-read>
          {t("button.this_is_wrong")}
        </Button>
      </div>
    </>
  );
}

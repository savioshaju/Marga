"use client";

import { useLayoutEffect, useRef } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import s from "./Ask.module.css";

/** Marga keeps one plan for each person, so it asks before a new one replaces it. */
export function NewPlanDialog({ onKeep, onStart }: { onKeep: () => void; onStart: () => void }) {
  const { t } = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);

  // showModal keeps the keyboard inside, closes on Escape and gives focus back to the opener afterwards.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    keep.current!.focus(); // the choice that loses nothing
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`dialog ${s.confirmDialog}`}
      aria-labelledby="new-plan-title"
      onClick={(event) => event.target === event.currentTarget && onKeep()}
      onClose={(event) => {
        // In development React opens this twice, so a late close event can belong to the first time.
        if (!event.currentTarget.open) onKeep();
      }}
    >
      <div className={s.confirmHead}>
        <span className={s.confirmBadge} aria-hidden="true">
          <Icon name="alert" />
        </span>
        <button type="button" className="btn quiet" aria-label={t("button.keep_old")} onClick={onKeep}>
          <Icon name="cross" />
        </button>
      </div>
      <h2 id="new-plan-title" className={s.confirmTitle}>
        {t("question.new_plan")}
      </h2>
      <div className={`row actions ${s.confirmActions}`}>
        <Button ref={keep} kind="secondary" onClick={onKeep}>
          {t("button.keep_old")}
        </Button>
        <Button kind="primary" icon="plus" onClick={onStart}>
          {t("button.start_new")}
        </Button>
      </div>
    </dialog>
  );
}

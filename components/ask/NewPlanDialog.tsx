"use client";

import { useLayoutEffect, useRef } from "react";
import { Button } from "@/components/Button";
import { useWords } from "@/components/words/WordsProvider";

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
      className="dialog"
      aria-labelledby="new-plan-title"
      onClose={(event) => {
        // In development React opens this twice, so a late close event can belong to the first time.
        if (!event.currentTarget.open) onKeep();
      }}
    >
      <h2 id="new-plan-title">{t("question.new_plan")}</h2>
      <div className="row actions">
        <Button kind="primary" onClick={onStart}>
          {t("button.start_new")}
        </Button>
        <Button ref={keep} kind="secondary" onClick={onKeep}>
          {t("button.keep_old")}
        </Button>
      </div>
    </dialog>
  );
}

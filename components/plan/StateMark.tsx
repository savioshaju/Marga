"use client";

import { Icon, type IconName } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import type { PlanItem } from "@/lib/planner/types";
import s from "./Plan.module.css";

const icons: Record<PlanItem["state"], IconName> = {
  ready: "check",
  fix: "alert",
  missing: "right",
  not_checked: "clock",
  not_asked: "question",
};

/** Ready, Fix and the other states of a paper. The word always stands beside the colour. */
export function StateMark({ state }: { state: PlanItem["state"] }) {
  const { t } = useWords();
  return (
    <span className={s.state} data-state={state} data-read>
      <Icon name={icons[state]} />
      {t(`state.${state}`)}
    </span>
  );
}

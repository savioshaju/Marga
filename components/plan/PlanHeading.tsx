import { useWords } from "@/components/words/WordsProvider";
import s from "./Plan.module.css";

/** Both the outline and the dated plan count only papers Marga has checked. */
export function PlanHeading({ done, total }: { done: number; total: number }) {
  const { t } = useWords();
  const count = t("label.ready_count", { done: String(done), all: String(total) });
  return (
    <div className={s.headBox}>
      <div className={s.head}>
        <h2 id="plan-title" tabIndex={-1} data-read>
          {t("label.plan")}
        </h2>
        <p role="status" data-read data-complete={done === total && total > 0}>
          <span key={count}>{count}</span>
        </p>
      </div>
      <progress className={s.progress} value={done} max={total || 1} aria-labelledby="plan-title" aria-valuetext={count} />
    </div>
  );
}

"use client";

import type { CSSProperties } from "react";
import { weekdayLetter } from "@/components/words/dayInWords";
import { useWords } from "@/components/words/WordsProvider";
import type { CountedDay } from "@/lib/planner/lastSafeDay";
import s from "./DayStrip.module.css";

/** Every day from the last safe day to the day the paper is needed. The words above it give both dates, so it is only a picture. */
export function DayStrip({ days }: { days: CountedDay[] }) {
  const { t } = useWords();
  const jobs = ["apply", "office", "closed", "spare", "needed"] as const;
  return (
    <div className={s.box} aria-hidden="true">
      {/* Five to a row where the box is narrow and ten where it is wide, so no day or two is left on a line of its own. */}
      <ol className={s.days} style={{ "--few": Math.min(days.length, 5), "--many": Math.min(days.length, 10) } as CSSProperties}>
        {days.map(({ day, job }, i) => (
          <li key={day} data-job={job} style={{ "--back": days.length - 1 - i } as CSSProperties}>
            <small>{weekdayLetter(day, t("date.weekdays"))}</small>
            <b>{Number(day.slice(8))}</b>
          </li>
        ))}
      </ol>
      <ul className={s.key}>
        {jobs
          .filter((job) => days.some((one) => one.job === job))
          .map((job) => (
            <li key={job} data-job={job}>
              {t(`label.strip_${job}`)}
            </li>
          ))}
      </ul>
    </div>
  );
}

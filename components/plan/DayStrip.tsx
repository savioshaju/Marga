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
      <ol className={s.days}>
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

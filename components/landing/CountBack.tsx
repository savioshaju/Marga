"use client";

import type { CSSProperties } from "react";
import { useWords } from "@/components/words/WordsProvider";
import s from "./CountBack.module.css";

// The sample story: papers are needed on Monday 15 February 2027 and the office takes 6 working days.
const days = [
  { day: 6, job: "apply" },
  { day: 7, job: "closed" },
  { day: 8, job: "office" },
  { day: 9, job: "office" },
  { day: 10, job: "office" },
  { day: 11, job: "office" },
  { day: 12, job: "office" },
  { day: 13, job: "office" },
  { day: 14, job: "spare" },
  { day: 15, job: "college" },
];

/** Counts back from the college date to the last safe day. The sentence above it says the same in words. */
export function CountBack({ shown }: { shown: boolean }) {
  const { t, lang } = useWords();
  const weekday = new Intl.DateTimeFormat(`${lang}-IN`, { weekday: "narrow", timeZone: "UTC" });

  return (
    <div className={s.box} data-shown={shown} aria-hidden="true">
      <ol className={s.days}>
        {days.map(({ day, job }, i) => (
          <li key={day} data-job={job} style={{ "--back": days.length - 1 - i } as CSSProperties}>
            {/* A browser may shorten a weekday differently from the server. Either is fine. */}
            <small suppressHydrationWarning>{weekday.format(Date.UTC(2027, 1, day))}</small>
            <b>{day}</b>
          </li>
        ))}
      </ol>
      <ul className={s.key}>
        <li data-job="apply">{t("page.story_apply")}</li>
        <li data-job="office">{t("page.story_office")}</li>
        <li data-job="college">{t("page.story_college")}</li>
      </ul>
    </div>
  );
}

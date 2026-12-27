"use client";

import { dayInWords } from "./dayInWords";
import { useWords } from "./WordsProvider";

/** Writes a date in the reader's language, with its weekday: "Saturday, 6 February 2027". */
export function useDay(): (day: string, withWeekday?: boolean) => string {
  const { t } = useWords();
  return (day, withWeekday = true) => dayInWords(day, t("date.months"), withWeekday ? t("date.weekdays") : undefined);
}

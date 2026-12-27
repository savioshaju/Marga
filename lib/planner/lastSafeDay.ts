import type { Office } from "@/lib/agent/parts/types";
import { addDays, addMonths, weekdayOf } from "./dates";

/** Two calendar days between having the paper and needing it. */
export const spareDays = 2;

/** What each day is for, from the last safe day up to the day the paper is needed. */
export type CountedDay = { day: string; job: "apply" | "office" | "closed" | "spare" | "needed" };

function isOpen(day: string, office: Office): boolean {
  return office.days.includes(weekdayOf(day)) && !office.closedDates.includes(day);
}

/**
 * Counts back from the day a paper is needed, one day at a time:
 * the day itself, the spare days, the office's working days, then the last open day before them.
 */
export function countBack(neededBy: string, workingDays: number, office: Office | null): CountedDay[] {
  const readyBy = addDays(neededBy, -spareDays);
  const days: CountedDay[] = [{ day: neededBy, job: "needed" }];
  for (let day = addDays(neededBy, -1); day > readyBy; day = addDays(day, -1)) days.unshift({ day, job: "spare" });

  if (workingDays === 0 || !office) return [{ day: readyBy, job: "apply" }, ...days];
  if (office.days.length === 0) throw new Error(`${office.name} has no open days, so no day can be counted`);

  let left = workingDays;
  for (let day = readyBy; ; day = addDays(day, -1)) {
    if (!isOpen(day, office)) {
      days.unshift({ day, job: "closed" });
    } else if (left > 0) {
      days.unshift({ day, job: "office" });
      left -= 1;
    } else {
      return [{ day, job: "apply" }, ...days];
    }
  }
}

/** The last day to apply for a paper and still have it in time. Everyone else copies this day from the plan. */
export function lastSafeDay(neededBy: string, workingDays: number, office: Office | null): string {
  return countBack(neededBy, workingDays, office)[0].day;
}

/**
 * The last day a paper is valid. The date printed on it wins.
 * Without one it is the issue date plus the official number of months, minus one day.
 */
export function lastValidDay(issueDate: string | null, expiryDate: string | null, months: number | null): string | null {
  if (expiryDate) return expiryDate;
  return issueDate && months ? addDays(addMonths(issueDate, months), -1) : null;
}

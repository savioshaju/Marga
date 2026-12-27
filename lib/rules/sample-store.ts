import { todayInIndia } from "../planner/dates";
import { SAMPLE_CHANGES_STORAGE_KEY } from "./index";
import type { SampleChange } from "./types";

export const DEFAULT_SAMPLE_CHANGE: SampleChange = {
  oldRule: "scholarship-college-date@1",
  newRule: "scholarship-college-date@2",
  oldLine: "SAMPLE LINE: College verification closes on 15 February 2027.",
  newLine: "SAMPLE LINE: College verification closes on 12 February 2027.",
  newDate: "2027-02-12",
  approvedOn: null,
};

export function saveSampleChanges(changes: SampleChange[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SAMPLE_CHANGES_STORAGE_KEY,
      JSON.stringify(changes)
    );
  } catch {
    // Ignore storage errors
  }
}

export function proposeSampleDateChange(
  newDate: string,
  existing: SampleChange[] = []
): SampleChange[] {
  const formatted = formatEnglishDate(newDate);
  const next: SampleChange = {
    oldRule: "scholarship-college-date@1",
    newRule: "scholarship-college-date@2",
    oldLine: "SAMPLE LINE: College verification closes on 15 February 2027.",
    newLine: `SAMPLE LINE: College verification closes on ${formatted}.`,
    newDate,
    approvedOn: null,
  };
  const filtered = existing.filter((c) => c.oldRule !== next.oldRule);
  return [...filtered, next];
}

export function approveSampleChange(
  changes: SampleChange[],
  oldRule: SampleChange["oldRule"],
  today: string = todayInIndia()
): SampleChange[] {
  return changes.map((c) =>
    c.oldRule === oldRule ? { ...c, approvedOn: today } : c
  );
}

function formatEnglishDate(isoDate: string): string {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return isoDate;
  return `${d} ${months[m - 1]} ${y}`;
}

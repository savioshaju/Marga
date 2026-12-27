export type Weekday = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

const weekdays: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const oneDay = 86_400_000;

// A date is always text such as "2027-02-15". UTC only does the counting, so no clock or time zone can move a day.
const toNumber = (day: string) => Date.parse(`${day}T00:00:00Z`);
const toDay = (number: number) => new Date(number).toISOString().slice(0, 10);

/** Today's date in India, as "2027-02-01". Servers run on other clocks, so never use the machine's own date. */
export function todayInIndia(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** True only for a day that exists, so "2027-02-30" is not one. */
export function isDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const number = toNumber(text);
  return !Number.isNaN(number) && toDay(number) === text;
}

export function addDays(day: string, days: number): string {
  return toDay(toNumber(day) + days * oneDay);
}

/** If the date does not exist, such as 31 February, it becomes the last day of that month. */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number);
  const lastDate = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return toDay(Date.UTC(year, month - 1 + months, Math.min(date, lastDate)));
}

export function weekdayOf(day: string): Weekday {
  return weekdays[new Date(toNumber(day)).getUTCDay()];
}

/** Age in full years on a given day. */
export function ageOn(birthDate: string, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return addMonths(birthDate, years * 12) > day ? years - 1 : years;
}

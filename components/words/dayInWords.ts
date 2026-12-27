/**
 * "Saturday, 6 February 2027" in any of our languages.
 * Browsers do not know dates in all ten languages, so the names come from our own language files.
 * The digits are the same in every language. The two lists are texts such as "January|February|…".
 */
export function dayInWords(day: string, months: string, weekdays?: string): string {
  const { weekday, date, monthAndYear } = partsOfDay(day, months, weekdays);
  return weekday ? `${weekday}, ${date} ${monthAndYear}` : `${date} ${monthAndYear}`;
}

/** The same date in its parts, for a calendar tile. */
export function partsOfDay(day: string, months: string, weekdays?: string) {
  const [year, month, date] = day.split("-").map(Number);
  return {
    weekday: weekdays ? weekdays.split("|")[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] : "",
    date,
    monthAndYear: `${months.split("|")[month - 1]} ${year}`,
  };
}

/** The first letter of a weekday, for a small calendar. In Indian scripts one letter can be several characters. */
export function weekdayLetter(day: string, weekdays: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const name = weekdays.split("|")[new Date(Date.UTC(year, month - 1, date)).getUTCDay()];
  if (!("Segmenter" in Intl)) return name.slice(0, 2);
  return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(name)][0].segment;
}

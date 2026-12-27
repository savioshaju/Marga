import { addDays } from "../planner/dates";

export interface CalendarEvent {
  uid: string;
  title: string;
  /** Date in India as "YYYY-MM-DD" (all-day event). */
  date: string;
  description: string;
  location?: string | null;
  /** Optional reminder alarm days before the event (e.g. 2 for 2 days prior). */
  alarmDaysBefore?: number;
}

function toCompactDate(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Builds a zero-OAuth one-tap "Add to Google Calendar" URL.
 * Works for guests and signed-in users with zero extra Google permissions.
 */
export function buildGoogleCalendarUrl(event: CalendarEvent): string {
  const start = toCompactDate(event.date);
  const end = toCompactDate(addDays(event.date, 1));
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${start}/${end}`,
    details: event.description,
  });
  if (event.location) {
    params.set("location", event.location);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Builds a valid RFC 5545 `.ics` file string compatible with Google Calendar,
 * Apple Calendar, Outlook, and Android Calendar.
 * Each event includes a `VALARM` notification `alarmDaysBefore` days prior (default 2).
 */
export function buildIcsContent(events: CalendarEvent[]): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Marga//Public Service Planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const event of events) {
    const start = toCompactDate(event.date);
    const end = toCompactDate(addDays(event.date, 1));
    const daysBefore = event.alarmDaysBefore ?? 2;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeIcsText(event.uid)}@marga.app`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${start}`);
    lines.push(`DTEND;VALUE=DATE:${end}`);
    lines.push(`SUMMARY:${escapeIcsText(event.title)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
    if (event.location) {
      lines.push(`LOCATION:${escapeIcsText(event.location)}`);
    }
    if (daysBefore > 0) {
      lines.push("BEGIN:VALARM");
      lines.push(`TRIGGER:-P${daysBefore}D`);
      lines.push("ACTION:DISPLAY");
      lines.push(`DESCRIPTION:${escapeIcsText(event.title)}`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Triggers a browser download of an `.ics` file containing one or more events.
 */
export function downloadIcsFile(filename: string, events: CalendarEvent[]): void {
  if (typeof window === "undefined" || events.length === 0) return;
  const content = buildIcsContent(events);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

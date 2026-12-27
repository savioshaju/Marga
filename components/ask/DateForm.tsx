"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { AddToCalendar } from "@/components/plan/AddToCalendar";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import { toDate } from "@/lib/agent/parts";
import { addDays, todayInIndia, weekdayOf } from "@/lib/planner/dates";
import s from "./Ask.module.css";

/** Fixed Indian national holidays (MM-DD) when government offices are closed. */
const FIXED_HOLIDAYS = new Set(["01-26", "08-15", "10-02"]);

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isHolidayOrClosed(day: string): boolean {
  if (weekdayOf(day) === "sun") return true;
  return FIXED_HOLIDAYS.has(day.slice(5));
}

function nextOpenDay(day: string): string {
  let cursor = day;
  while (isHolidayOrClosed(cursor)) {
    cursor = addDays(cursor, 1);
  }
  return cursor;
}

type Props = {
  /** Offers a monthly calendar to choose from, for the day someone wants to submit. */
  suggest?: boolean;
  onDay: (day: string) => void;
};

/** Asks for a date: a calendar with holidays disabled for submission days, or day/month/year boxes for past dates. */
export function DateForm({ suggest = false, onDay }: Props) {
  const { t } = useWords();
  const inWords = useDay();
  const id = useId();
  const today = todayInIndia();
  const [todayYear, todayMonth] = today.split("-").map(Number);

  const [typing, setTyping] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ year: todayYear, month: todayMonth });
  const form = useRef<HTMLFormElement>(null);

  const months = useMemo(
    () => t("date.months").split("|").map((m) => m.trim()),
    [t],
  );
  const weekdays = useMemo(
    () => t("date.weekdays").split("|").map((w) => w.trim()),
    [t],
  );
  const years = useMemo(
    () =>
      suggest
        ? Array.from({ length: 5 }, (_, i) => todayYear + i)
        : Array.from({ length: 110 }, (_, i) => todayYear + 15 - i),
    [suggest, todayYear],
  );

  if (!typing) {
    const { year, month } = cursor;
    const firstIso = `${year}-${pad2(month)}-01`;
    const firstWeekday = new Date(`${firstIso}T00:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const canPrev = !suggest || year > todayYear || (year === todayYear && month > todayMonth);

    function shiftMonth(delta: number) {
      let nextMonth = month + delta;
      let nextYear = year;
      if (nextMonth < 1) {
        nextMonth = 12;
        nextYear -= 1;
      } else if (nextMonth > 12) {
        nextMonth = 1;
        nextYear += 1;
      }
      setCursor({ year: nextYear, month: nextMonth });
    }

    const cells: Array<string | null> = [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: daysInMonth }, (_, idx) => `${year}-${pad2(month)}-${pad2(idx + 1)}`),
    ];

    const quickChoices = suggest
      ? [
          { label: "In 1 week", date: nextOpenDay(addDays(today, 7)) },
          { label: "In 2 weeks", date: nextOpenDay(addDays(today, 14)) },
          { label: "In 1 month", date: nextOpenDay(addDays(today, 30)) },
        ]
      : [];

    return (
      <div className={s.calendar} data-no-tts="true" role="group" aria-label={`${months[month - 1] ?? ""} ${year}`}>
        {quickChoices.length > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.45rem",
              marginBottom: "0.75rem",
              paddingBottom: "0.65rem",
              borderBottom: "1px solid var(--line)",
            }}
            role="group"
            aria-label="Quick date options"
          >
            {quickChoices.map((choice) => (
              <button
                key={choice.label}
                type="button"
                className="btn outline"
                aria-pressed={picked === choice.date}
                style={{
                  minHeight: "2.45rem",
                  padding: "0.3rem 0.75rem",
                  fontSize: "0.86rem",
                  background: picked === choice.date ? "var(--mint)" : undefined,
                }}
                onClick={() => {
                  const [cy, cm] = choice.date.split("-").map(Number);
                  setCursor({ year: cy, month: cm });
                  setPicked(choice.date);
                }}
              >
                {choice.label}
              </button>
            ))}
          </div>
        )}
        <div className={s.calHead}>
          <button
            type="button"
            className="btn quiet"
            disabled={!canPrev}
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
          >
            <Icon name="back" />
          </button>
          <div className={s.calSelects}>
            <select
              aria-label={t("label.month")}
              value={month}
              onChange={(e) => setCursor({ year, month: Number(e.target.value) })}
            >
              {months.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label={t("label.year")}
              value={year}
              onChange={(e) => setCursor({ year: Number(e.target.value), month })}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn quiet"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
          >
            <Icon name="forward" />
          </button>
        </div>

        <div className={s.calGrid}>
          {weekdays.slice(0, 7).map((w, idx) => (
            <span key={idx} className={s.calWeekday} data-sun={idx === 0 || undefined}>
              {w.slice(0, 3)}
            </span>
          ))}
          {cells.map((day, idx) => {
            if (!day) return <span key={`empty-${idx}`} aria-hidden="true" />;
            const isPast = suggest && day < today;
            const isHoliday = suggest && isHolidayOrClosed(day);
            const disabled = isPast || isHoliday;
            const isToday = day === today;
            const dayNum = Number(day.slice(8));
            return (
              <button
                key={day}
                type="button"
                className={s.calDay}
                disabled={disabled}
                data-today={isToday || undefined}
                data-selected={day === picked || undefined}
                data-holiday={isHoliday || undefined}
                aria-pressed={day === picked}
                aria-label={inWords(day)}
                onClick={() => setPicked(day)}
              >
                {dayNum}
              </button>
            );
          })}
        </div>

        {picked && (
          <div className={s.calConfirm} role="status" aria-live="polite">
            <span data-read>{inWords(picked)}</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}>
              {suggest && picked >= today && (
                <AddToCalendar
                  event={{
                    uid: `chosen-submit-${picked}`,
                    title: "Submit papers (Marga plan)",
                    date: picked,
                    description: `Planned submission date chosen in Marga. ${t("page.safety")}`,
                    alarmDaysBefore: 2,
                  }}
                  label="Calendar"
                  filename={`marga-submit-${picked}.ics`}
                />
              )}
              <Button kind="primary" icon="check" onClick={() => onDay(picked)}>
                {t("button.send_date")}
              </Button>
            </div>
          </div>
        )}

        <div className={s.calFoot}>
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              setTyping(true);
              requestAnimationFrame(() => form.current?.querySelector("input")?.focus());
            }}
          >
            {t("label.other_day")}
          </button>
        </div>
      </div>
    );
  }

  function send() {
    const [day, month, year] = ["day", "month", "year"].map((name) => {
      const field = form.current!.elements.namedItem(name) as HTMLInputElement;
      return field.value.trim();
    });
    const date = toDate(`${day}/${month}/${year}`);
    if (date) return onDay(date);
    setWrong(true);
    const fields = Array.from(form.current!.querySelectorAll("input"));
    (fields.find((field) => !field.value.trim()) ?? fields[0]).focus();
  }

  const parts = [
    { name: "day", label: t("label.day"), length: 2 },
    { name: "month", label: t("label.month"), length: 2 },
    { name: "year", label: t("label.year"), length: 4 },
  ];
  return (
    <form
      ref={form}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      noValidate
    >
      <div className={s.date}>
        {parts.map(({ name, label, length }) => (
          <div key={name} className={s.part} data-part={name} data-wrong={wrong}>
            <label htmlFor={`${id}-${name}`}>{label}</label>
            <input
              id={`${id}-${name}`}
              name={name}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={length}
              aria-invalid={wrong}
              aria-describedby={wrong ? `${id}-error` : undefined}
              onInput={() => setWrong(false)}
            />
          </div>
        ))}
      </div>
      {wrong && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {t("error.check_date")}
        </p>
      )}
      <div className={`row actions ${s.send}`}>
        <Button kind="primary" type="submit">
          {t("button.send_date")}
        </Button>
      </div>
    </form>
  );
}

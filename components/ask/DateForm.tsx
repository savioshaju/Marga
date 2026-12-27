"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { partsOfDay } from "@/components/words/dayInWords";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import { toDate } from "@/lib/agent/parts";
import { addDays, todayInIndia, weekdayOf } from "@/lib/planner/dates";
import s from "./Ask.module.css";

/** Offices are closed on Sunday, so a suggested day is never one. */
const notSunday = (day: string) => (weekdayOf(day) === "sun" ? addDays(day, 1) : day);

type Props = {
  /** Offers a few days to choose from, for the day someone wants to submit. */
  suggest?: boolean;
  onDay: (day: string) => void;
};

/** Asks for a date the way it is printed on Indian papers: day, month, year. */
export function DateForm({ suggest = false, onDay }: Props) {
  const { t } = useWords();
  const inWords = useDay();
  const id = useId();
  const [typing, setTyping] = useState(!suggest);
  const [wrong, setWrong] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  if (!typing) {
    const today = todayInIndia();
    return (
      <div className={s.days}>
        {[7, 14, 30].map((days) => {
          const day = notSunday(addDays(today, days));
          const { weekday, date, monthAndYear } = partsOfDay(day, t("date.months"), t("date.weekdays"));
          return (
            // A leaf of a calendar to the eye. It is said, and read aloud, as one date.
            <Button key={days} kind="secondary" onClick={() => onDay(day)} aria-label={inWords(day)} data-read={inWords(day)}>
              <span className={s.leaf}>
                <span>{weekday}</span>
                <b>{date}</b>
                <span>{monthAndYear}</span>
              </span>
            </Button>
          );
        })}
        <Button
          onClick={() => {
            setTyping(true);
            requestAnimationFrame(() => form.current?.querySelector("input")?.focus());
          }}
          data-read
        >
          <span className={s.leaf}>
            <Icon name="calendar" />
            <span>{t("label.other_day")}</span>
          </span>
        </Button>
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

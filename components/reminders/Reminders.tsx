"use client";

import { describeDelivery, type DeliveryResult } from "@/lib/reminders/results";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import type { TextKey } from "@/components/words/files";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney, saveJourney, visitorId } from "@/lib/agent/journey";
import type { Journey } from "@/lib/agent/types";
import { todayInIndia } from "@/lib/planner/dates";
import { downloadIcsFile } from "@/lib/reminders/calendar";
import { isDone, keepList, listIdOf, useLists } from "@/lib/todo";
import s from "./Reminders.module.css";

const STOP_CODE = "marga.stopCode";

/** "98765 43210" is an Indian number. Anything else must be written with its country code. */
function phoneNumber(typed: string): string {
  const digits = typed.replace(/[\s()-]/g, "");
  return /^\d{10}$/.test(digits) ? `+91${digits}` : digits;
}

async function send(address: string, body: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const response = await fetch(address, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ok: response.ok, data: await response.json() };
  } catch {
    return { ok: false, data: {} };
  }
}

type Said = { detail?: string; words: TextKey; values?: Record<string, string>; wrong?: boolean };

/** "Remind me", and the Stop button. */
export function Reminders() {
  const { t, lang } = useWords();
  const day = useDay();
  const { lists } = useLists();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const [phone, setPhone] = useState("");
  const [journey, setJourney] = useState<Journey | null>(null);

  // The link in a message carries the code. Otherwise this phone remembers its own.
  useEffect(() => {
    keepList(loadJourney());
    setJourney(loadJourney());
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STOP_CODE);
    } catch {
      // Storage is blocked.
    }
    setCode(new URLSearchParams(window.location.search).get("stopCode") ?? saved ?? loadJourney()?.stopCode ?? null);
  }, []);

  // Only a paper with a day that has not passed, and each pair of paper and day once.
  const today = todayInIndia();
  // The to-do lists, and the plan on the ask page while it has not been added to them.
  const added = journey !== null && lists.some((list) => list.id === listIdOf(journey));
  const dated = [
    ...lists
      .filter((list) => !list.archived)
      .flatMap((list) => list.tasks)
      .flatMap((task) => (task.paper && task.date && !isDone(task) ? [{ paper: task.paper, lastSafeDay: task.date }] : [])),
    ...(added ? [] : (journey?.plan?.items ?? [])).flatMap((item) =>
      item.state !== "ready" && item.lastSafeDay ? [{ paper: item.paper, lastSafeDay: item.lastSafeDay }] : [],
    ),
  ];
  const items = [
    ...new Map(dated.filter((item) => item.lastSafeDay >= today).map((item) => [`${item.paper} ${item.lastSafeDay}`, item])).values(),
  ].sort((a, b) => a.lastSafeDay.localeCompare(b.lastSafeDay));
  const paperName = (paper: string) => t(`paper.${paper}` as TextKey);

  function keepCode(next: string | null) {
    setCode(next);
    try {
      if (next) localStorage.setItem(STOP_CODE, next);
      else localStorage.removeItem(STOP_CODE);
    } catch {
      // Storage is blocked. The link in the message still works.
    }
    const journey = loadJourney();
    if (journey) saveJourney({ ...journey, stopCode: next });
  }

  async function remind(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const number = phoneNumber(String(data.get("phone")));
    const agreed = data.get("agreed") === "on";
    if ((!email && !number) || !agreed || (number && !/^\+\d{8,15}$/.test(number))) {
      setSaid({ words: "remind.need", wrong: true });
      return;
    }
    setBusy(true);
    setSaid(null);
    const answer = await send("/api/reminders", {
      lang,
      email: email || null,
      phone: number || null,
      phoneBy: number ? data.get("phoneBy") : null,
      agreed,
      items,
      visitorId: visitorId(),
    });
    setBusy(false);
    if (answer.ok && typeof answer.data.stopCode === "string") {
      keepCode(answer.data.stopCode);
      setSaid({ words: "remind.saved" });
    } else {
      const limit = answer.data.error === "daily_limit" || answer.data.error === "visitor_limit";
      setSaid({ words: limit ? "remind.limit" : "remind.not_saved", wrong: true });
    }
  }

  async function sendNow() {
    setBusy(true);
    const answer = await send("/api/reminders/send-now", { stopCode: code });
    setBusy(false);
    setSaid(
      answer.ok
        ? { words: "remind.sent", detail: describeDelivery(answer.data.results as DeliveryResult[]) }
        : { words: "error.went_wrong", wrong: true },
    );
  }

  async function stop() {
    setBusy(true);
    const answer = await send("/api/reminders/stop", { stopCode: code, paper: null });
    setBusy(false);
    if (answer.ok) {
      keepCode(null);
      setSaid({ words: "remind.stopped" });
    } else {
      setSaid({ words: "error.went_wrong", wrong: true });
    }
  }

  function toCalendar() {
    downloadIcsFile(
      "marga-reminders.ics",
      items.map((item) => ({
        uid: `${item.paper}-${item.lastSafeDay}`,
        title: t("todo.get", { paper: paperName(item.paper) }),
        date: item.lastSafeDay,
        description: "Marga",
        alarmDaysBefore: 2,
      })),
    );
    setSaid({ words: "todo.reminded" });
  }

  return (
    <PageFrame>
      <div className={s.page}>
        <p>
          <Button kind="quiet" icon="back" href="/todo">
            {t("button.back")}
          </Button>
        </p>
        <h1 data-read>{t("button.remind_me")}</h1>
        <p data-read>{t("remind.intro")}</p>

        {said && (
          <p className={s.said} data-wrong={said.wrong} role="status">
            <Icon name={said.wrong ? "alert" : "check"} />
            {said.detail ?? t(said.words, said.values)}
          </p>
        )}

        {code && (
          <section className={s.card}>
            <div className={s.buttons}>
              <Button kind="secondary" icon="forward" onClick={sendNow} disabled={busy}>
                {t("remind.send_now")}
              </Button>
              <Button kind="outline" icon="stop" onClick={stop} disabled={busy}>
                {t("remind.stop_all")}
              </Button>
            </div>
          </section>
        )}

        {items.length === 0 ? (
          <section className={s.card}>
            <p data-read>{t("remind.none")}</p>
            <div className={s.buttons}>
              <Button kind="primary" icon="mic" href="/ask">
                {t("page.ask_title")}
              </Button>
            </div>
          </section>
        ) : (
          <>
            <section className={s.card}>
              <ul className={s.items}>
                {items.map((item) => (
                  <li key={`${item.paper} ${item.lastSafeDay}`} data-read>
                    <Icon name="calendar" />
                    <b>{paperName(item.paper)}</b>
                    <span>{day(item.lastSafeDay, false)}</span>
                  </li>
                ))}
              </ul>
              <div className={s.buttons}>
                <Button kind="secondary" icon="calendar" onClick={toCalendar}>
                  {t("remind.calendar")}
                </Button>
              </div>
            </section>

            <form className={s.card} onSubmit={remind} noValidate>
              <label>
                <span>{t("remind.email")}</span>
                <input name="email" type="email" autoComplete="email" />
              </label>
              <label>
                <span>{t("remind.phone")}</span>
                <input name="phone" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
              </label>
              {phone.trim() && (
                <div className={s.by}>
                  <label>
                    <input type="radio" name="phoneBy" value="sms" defaultChecked />
                    SMS
                  </label>
                  <label>
                    <input type="radio" name="phoneBy" value="whatsapp" />
                    WhatsApp
                  </label>
                </div>
              )}
              <label className={s.agree}>
                <input type="checkbox" name="agreed" />
                <span>{t("remind.agree")}</span>
              </label>
              <div className={s.buttons}>
                <Button kind="primary" icon="bell" type="submit" disabled={busy}>
                  {t("button.remind_me")}
                </Button>
                <Button kind="quiet" icon="todo" href="/todo">
                  {t("todo.nav")}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </PageFrame>
  );
}

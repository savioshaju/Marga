"use client";

import { describeDelivery, type DeliveryResult } from "@/lib/reminders/results";

import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { AddToCalendar } from "@/components/plan/AddToCalendar";
import { useWords } from "@/components/words/WordsProvider";
import { getAccount } from "@/lib/account";
import type { Journey } from "@/lib/agent/types";
import type { Plan } from "@/lib/planner/types";
import type { CalendarEvent } from "@/lib/reminders/calendar";
import type { PhoneChannel, ReminderRequest } from "@/lib/reminders/types";
import s from "./RemindMeCard.module.css";

const ERROR_MESSAGES: Record<string, string> = {
  bad_request: "Check your email or phone number (+91...) and tick the agreement box.",
  test_limit: "This plan has reached its three daily test sends.",
  no_pending: "No upcoming reminders remain for this plan.",
  visitor_limit: "You have already saved the maximum reminders for today.",
  daily_limit: "The site has reached today’s reminder limit. Try adding to Calendar instead.",
  not_saved: "Could not reach the reminder service right now. Try Google Calendar below.",
};

type Props = {
  journey: Journey & { plan: Plan };
};

/**
 * Inline reminder card shown at the end of a plan inside `/ask`:
 * asks "Should I remind you?" with elderly-friendly tickboxes for
 * Email (Gmail SMTP) and Phone (Twilio WhatsApp / SMS), saves to Neon Postgres
 * via POST /api/reminders, and offers live "Test once per channel" + Google Calendar/.ics.
 */
export function RemindMeCard({ journey }: Props) {
  const { lang, t } = useWords();
  const { plan } = journey;

  const [useEmail, setUseEmail] = useState(true);
  const [email, setEmail] = useState("");
  const [usePhone, setUsePhone] = useState(false);
  const [phone, setPhone] = useState("+91");
  const [phoneBy, setPhoneBy] = useState<PhoneChannel>("whatsapp");
  const [agreed, setAgreed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stopCode, setStopCode] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const account = getAccount();
    if (!account.isGuest && account.email) {
      setEmail((prev) => prev || account.email!);
    }
  }, []);

  const pendingItems = plan.items
    .filter((item) => item.state !== "ready" && item.lastSafeDay !== null)
    .map((item) => ({ paper: item.paper, lastSafeDay: item.lastSafeDay! }));

  const fallbackPaper = plan.items[0]?.paper;
  const itemsToRemind =
    pendingItems.length > 0
      ? pendingItems
      : fallbackPaper
        ? [{ paper: fallbackPaper, lastSafeDay: plan.neededBy }]
        : [];

  const goalEvent: CalendarEvent = {
    uid: `goal-${plan.service}-${plan.neededBy}`,
    title: `${t(`service.${plan.service}`)} deadline (Marga)`,
    date: plan.neededBy,
    description: `${t(`needed_by.${plan.neededByWhy}`)}. ${t("page.safety")}`,
    alarmDaysBefore: 2,
  };
  const allEvents: CalendarEvent[] = [
    ...pendingItems.map((item) => ({
      uid: `paper-${plan.service}-${item.paper}-${item.lastSafeDay}`,
      title: `Apply: ${t(`paper.${item.paper}`)} (Marga)`,
      date: item.lastSafeDay,
      description: t("page.safety"),
      alarmDaysBefore: 2,
    })),
    goalEvent,
  ];

  async function handleSave() {
    setError(null);
    setInfo(null);

    if (!agreed) {
      setError("Tick the agreement box so I know it is okay to send reminders.");
      return;
    }
    if (!useEmail && !usePhone) {
      setError("Tick Email, Phone, or both.");
      return;
    }
    if (itemsToRemind.length === 0) {
      setError("No upcoming dates found in this plan.");
      return;
    }

    const payload: ReminderRequest = {
      lang,
      email: useEmail ? email.trim() : null,
      phone: usePhone ? phone.replace(/\s+/g, "") : null,
      phoneBy: usePhone ? phoneBy : null,
      agreed: true,
      items: itemsToRemind,
    };

    setBusy(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { stopCode?: string; error?: string };
      if (!res.ok || !data.stopCode) {
        setError(ERROR_MESSAGES[data.error ?? "not_saved"] ?? ERROR_MESSAGES.not_saved);
        return;
      }
      setStopCode(data.stopCode);
      setInfo(
        `Saved! I will remind you 2 days before and on each date (${itemsToRemind.length} paper${itemsToRemind.length === 1 ? "" : "s"}).`
      );
    } catch {
      setError(ERROR_MESSAGES.not_saved);
    } finally {
      setBusy(false);
    }
  }

  async function handleSendNow() {
    if (!stopCode) return;
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch("/api/reminders/send-now", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stopCode }),
      });
      const data = (await res.json()) as { results?: DeliveryResult[]; error?: string };
      if (!res.ok) {
        setError(ERROR_MESSAGES[data.error ?? "not_saved"] ?? ERROR_MESSAGES.not_saved);
        return;
      }
      setInfo(describeDelivery(data.results));
    } catch {
      setError(ERROR_MESSAGES.not_saved);
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    if (!stopCode) return;
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/reminders/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stopCode, paper: null }),
      });
      if (!response.ok || typeof (await response.json()).stopped !== "number") throw Error("Stop failed");
      setStopCode(null);
      setInfo("Stopped and deleted your reminder contact.");
    } catch {
      setError(ERROR_MESSAGES.not_saved);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.card} aria-label="Deadline reminders">
      <div className={s.header}>
        <Icon name="bell" />
        <div>
          <h3 className={s.title}>Should I remind you before your deadline?</h3>
          <p className={s.subtitle}>
            Choose how you want a reminder — 2 days before and on the last safe day.
            We never ask for an OTP or password.
          </p>
        </div>
      </div>

      {info && (
        <div className={s.status} role="status">
          {info}
        </div>
      )}
      {error && (
        <div className={s.error} role="alert">
          {error}
        </div>
      )}

      {!stopCode ? (
        <>
          <div className={s.option} data-checked={useEmail}>
            <label className={s.checkRow}>
              <input
                type="checkbox"
                checked={useEmail}
                onChange={(e) => setUseEmail(e.target.checked)}
              />
              <span>Email reminder</span>
            </label>
            {useEmail && (
              <input
                type="email"
                className={s.input}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-label="Email address for reminders"
              />
            )}
          </div>

          <div className={s.option} data-checked={usePhone}>
            <label className={s.checkRow}>
              <input
                type="checkbox"
                checked={usePhone}
                onChange={(e) => setUsePhone(e.target.checked)}
              />
              <span>Phone reminder (WhatsApp or SMS via Twilio)</span>
            </label>
            {usePhone && (
              <>
                <input
                  type="tel"
                  className={s.input}
                  placeholder="+919876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-label="Phone number with country code"
                />
                <div className={s.channelPills} role="group" aria-label="Phone channel">
                  <button
                    type="button"
                    className={s.pill}
                    aria-pressed={phoneBy === "whatsapp"}
                    onClick={() => setPhoneBy("whatsapp")}
                  >
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    className={s.pill}
                    aria-pressed={phoneBy === "sms"}
                    onClick={() => setPhoneBy("sms")}
                  >
                    SMS
                  </button>
                </div>
                {phoneBy === "whatsapp" && (
                  <p className={s.hint}>
                    {process.env.NEXT_PUBLIC_WHATSAPP_MODE !== "production" && (
                      <>For the Twilio sandbox, send <b>{process.env.NEXT_PUBLIC_WHATSAPP_JOIN || "join badly-lay"}</b> to{" "}
                      <b>{process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "+14155238886"}</b> on WhatsApp and wait for confirmation. </>
                    )}
                    Outside the 24-hour chat window WhatsApp requires an approved template. Select email too for backup.
                  </p>
                )}
              </>
            )}
          </div>

          <label className={s.consent}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>
              I agree to receive these reminders. Marga keeps only my contact,
              language, paper names, and dates, and deletes them after the last
              reminder.
            </span>
          </label>

          <div className={s.actions}>
            <Button
              kind="primary"
              icon="bell"
              disabled={busy}
              onClick={() => void handleSave()}
            >
              {busy ? "Saving..." : "Save reminder"}
            </Button>
          </div>
        </>
      ) : (
        <div className={s.actions}>
          <Button
            kind="primary"
            icon="send"
            disabled={busy}
            onClick={() => void handleSendNow()}
          >
            {busy ? "Sending..." : "Send test now"}
          </Button>
          <Button
            kind="quiet"
            icon="cross"
            disabled={busy}
            onClick={() => void handleStop()}
          >
            Stop reminders
          </Button>
        </div>
      )}

      <div className={s.calRow}>
        <span>Or save straight to your phone calendar:</span>
        <AddToCalendar
          event={goalEvent}
          allEvents={allEvents}
          label="Add to Google Calendar"
          filename={`marga-${plan.service}.ics`}
        />
      </div>
    </section>
  );
}

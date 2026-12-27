"use client";

import { useEffect, useRef, useState } from "react";
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  type CalendarEvent,
} from "@/lib/reminders/calendar";
import s from "./AddToCalendar.module.css";

type Props = {
  /** Primary single event (used for the one-tap Google Calendar link). */
  event: CalendarEvent;
  /** Optional full list of events for the `.ics` download (e.g. entire plan). */
  allEvents?: CalendarEvent[];
  /** Label shown on the trigger button. */
  label?: string;
  /** File name (without or with `.ics`) when downloading `.ics`. */
  filename?: string;
};

/**
 * Zero-OAuth Calendar control:
 * 1) One-tap "Google Calendar" link (no login scopes, no unverified-app warning).
 * 2) Download `.ics` file (works with Google, Apple, Outlook, and Android Calendar,
 *    with a built-in 2-day-before phone reminder alarm).
 */
export function AddToCalendar({
  event,
  allEvents,
  label = "Add to calendar",
  filename = "marga-plan.ics",
}: Props) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const googleUrl = buildGoogleCalendarUrl(event);
  const icsEvents = allEvents && allEvents.length > 0 ? allEvents : [event];
  const icsLabel =
    allEvents && allEvents.length > 1
      ? `Download full plan (${allEvents.length} dates)`
      : "Download .ics file";

  function handleDownload() {
    downloadIcsFile(filename, icsEvents);
    setSaved(true);
    setOpen(false);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div ref={wrapRef} className={s.wrap}>
      <button
        type="button"
        className={s.trigger}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
      >
        <CalendarIcon />
        <span>{saved ? "Saved .ics" : label}</span>
      </button>

      {open && (
        <div className={s.menu} role="menu" aria-label="Calendar options">
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={s.item}
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            <CalendarIcon />
            <span className={s.itemText}>
              <span>Google Calendar</span>
              <small>Opens pre-filled event in a new tab</small>
            </span>
          </a>

          <button
            type="button"
            className={s.item}
            role="menuitem"
            onClick={handleDownload}
          >
            <DownloadIcon />
            <span className={s.itemText}>
              <span>{icsLabel}</span>
              <small>Apple, Outlook &amp; phone alert (2 days before)</small>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
      <path d="M8 2.5v4M16 2.5v4M3 10h18" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3.5v12m0 0 4.5-4.5M12 15.5 7.5 11M4 19.5h16" />
    </svg>
  );
}

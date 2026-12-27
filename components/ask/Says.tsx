"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { OfficialPage } from "@/components/plan/OfficialPage";
import { SourceCards } from "@/components/plan/SourceCards";
import { QuickLinks } from "@/lib/rag/Links";
import { readNow } from "@/components/ReadAloud";
import type { TextKey } from "@/components/words/files";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import type { Line, TurnResult } from "@/lib/agent";
import { HowDecided } from "./HowDecided";
import { Mark } from "./Mark";
import { RemindMeCard } from "./RemindMeCard";
import s from "./Ask.module.css";

type SaysProps = {
  /** What it is about. When this changes, the keyboard, the screen reader and the page go on from here. */
  about: object;
  /** True after a message. Then the page goes to the new answer. False when the page has just opened. */
  isReply: boolean;
  /** True while someone types at a desk. Then the keyboard stays in the box. */
  keepKeyboard: boolean;
  /** True when the person spoke. Then Marga also answers aloud. */
  aloud: boolean;
  busy: boolean;
  children: ReactNode;
};

/** Marga's side. There is only one answer at a time, so nobody has to search a long chat for the next step. */
export function Says({ about, isReply, keepKeyboard, aloud, busy, children }: SaysProps) {
  const { t } = useWords();
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef<object | null>(null);
  const arrived = useRef<object | null>(null);

  // A new answer arrives the way someone would say it: sentence by sentence, then the ways to answer.
  // Nothing is replaced for this, so a screen reader still hears the answer as one change.
  useLayoutEffect(() => {
    if (arrived.current === about) return;
    arrived.current = about;
    if (!isReply || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const parts = box.current!.querySelectorAll(":scope > [role=status] > *, :scope > .row > *, :scope > :not([role=status], .row)");
    parts.forEach((part, i) =>
      part.animate([{ opacity: 0, translate: "0 0.75rem" }, { opacity: 1, translate: "0 0" }], {
        duration: 360,
        delay: Math.min(i, 8) * 70,
        easing: "cubic-bezier(0.2, 0.8, 0.25, 1)",
        fill: "backwards",
      }),
    );
  }, [about, isReply]);

  useEffect(() => {
    if (busy || seen.current === about) return;
    seen.current = about;
    if (!isReply) return;
    if (!keepKeyboard) box.current!.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    // The person's own words go to the top, with the answer below them. In a chat window only the chat scrolls.
    const thread = box.current!.closest<HTMLElement>(`.${s.thread}`)!;
    const log = thread.parentElement!;
    if (log.scrollHeight > log.clientHeight + 1) {
      log.scrollTo({ top: thread.offsetTop - 12, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    } else {
      const { top, bottom } = thread.getBoundingClientRect();
      if (top < 0 || bottom > innerHeight) thread.scrollIntoView({ block: "nearest" });
    }
    if (aloud) readNow(box.current!);
  }, [about, isReply, keepKeyboard, aloud, busy]);

  return (
    <section className={s.says} data-busy={busy}>
      <Mark busy={busy} />
      <div ref={box} className={s.words} aria-busy={busy}>
        {children}
      </div>
      {!busy && <QuickLinks className={s.quickLinks} target={box} />}
      {busy && (
        <p className={s.thinking} role="status">
          {t("label.thinking")}
        </p>
      )}
    </section>
  );
}

type Look = { tone: "stop" | "good" | "fix" | "care" | "plain"; icon: IconName | null };

/** Colour and icon of one sentence. The words always say the same thing as the colour. */
function lookOf(key: string | null): Look {
  // Someone in distress is not warned off: the reply is warm, not red.
  if (key === "refusal.need_help") return { tone: "care", icon: "heart" };
  if (key?.startsWith("refusal.")) return { tone: "stop", icon: "shield" };
  if (key?.startsWith("error.") || key === "form.warning" || key === "scam.warning") return { tone: "stop", icon: "alert" };
  if (key === "scam.what_now") return { tone: "fix", icon: "shield" };
  if (key?.startsWith("sign.")) return { tone: "plain", icon: "cross" };
  if (key === "reply.paper_ready" || key === "form.matches_official") return { tone: "good", icon: "check" };
  if (key === "reply.paper_fix" || key === "form.cannot_confirm") return { tone: "fix", icon: "alert" };
  return { tone: "plain", icon: null };
}

/** The last sentence is the question or the result, so it is the headline. A refusal or a warning says the main thing first. */
function headlineOf(lines: Line[]): Line | undefined {
  const last = lines.at(-1);
  return /^(instead\.|sign\.|scam\.what_now$)/.test(last?.key ?? "") ? lines[0] : last;
}

type AnswerProps = {
  now: TurnResult;
  /** The ways to answer. */
  children: ReactNode;
};

/** One answer: what Marga says, the ways to answer, and the official lines and steps behind it. */
export function Answer({ now, children }: AnswerProps) {
  const { t } = useWords();
  const formatDay = useDay();
  const [showReminder, setShowReminder] = useState(false);
  const { reply, journey, need, lines } = now;
  const headline = headlineOf(lines);

  const hintKey = need.kind === "detail" ? need.ask : null;
  const showKey = need.kind === "document" ? (need.docType === "old_licence" ? "show_licence" : "show_notice") : null;
  const inDistress = lines.some((line) => line.key === "refusal.need_help");
  // After a warning about a trick, the next thing to do is to call, not to answer a question about a form.
  const isTrick = lines.some((line) => line.key === "scam.what_now");
  const hint = inDistress || isTrick ? null : (hintKey ?? showKey);
  // The page to apply on, a reminder and a slip belong to the summed-up plan, not to every reply after it.
  const isSummary = /^reply\.(apply_by|too_late|all_ready|have_all)$/.test(lines.at(-1)?.key ?? "");
  const done = need.kind === "done" && journey.plan !== null && headline === lines.at(-1) && isSummary;
  const official = journey.plan?.items.find((item) => item.state !== "ready" && item.link)?.link ?? null;
  const hasUploadedContext = Boolean(
    journey.facts.licenceExpiry ||
      journey.facts.birthDate ||
      journey.facts.lastDate ||
      journey.facts.collegeDate ||
      journey.papers.some((p) => p.check !== null)
  );
  const askingSubmitDate =
    need.kind === "detail" && need.ask === "submit_on" && hasUploadedContext;

  const docSummaryParts: string[] = [];
  if (journey.facts.licenceExpiry) {
    docSummaryParts.push(`Licence valid till ${formatDay(journey.facts.licenceExpiry)}`);
  }
  if (journey.facts.birthDate) {
    docSummaryParts.push(`Born ${formatDay(journey.facts.birthDate)}`);
  }
  for (const p of journey.papers) {
    if (p.check?.result === "fix" && p.check.expiresOn) {
      docSummaryParts.push(`${t(`paper.${p.paper}`)} ended on ${formatDay(p.check.expiresOn)} (needs renewal)`);
    } else if (p.check?.result === "ready") {
      docSummaryParts.push(`${t(`paper.${p.paper}`)} is ready`);
    }
  }
  if (journey.facts.collegeDate) {
    docSummaryParts.push(`College date: ${formatDay(journey.facts.collegeDate)}`);
  }
  if (journey.facts.lastDate) {
    docSummaryParts.push(`Last date: ${formatDay(journey.facts.lastDate)}`);
  }

  return (
    <>
      <div role="status">
        {askingSubmitDate && (
          <p
            style={{
              marginBottom: "0.75rem",
              padding: "0.7rem 0.9rem",
              borderRadius: "0.85rem",
              background: "var(--mint)",
              border: "1.5px solid color-mix(in srgb, var(--teal) 35%, transparent)",
              fontSize: "0.94rem",
              lineHeight: 1.48,
            }}
            data-read
          >
            <b>Got it — I checked your document!</b>{" "}
            {docSummaryParts.length > 0 ? `${docSummaryParts.join(" · ")}. ` : ""}
            To prepare your personal schedule, tap a quick option below (like{" "}
            <b>In 1 week</b>) or pick any open day on the calendar.
          </p>
        )}
        {lines.map((line, i) => {
          const { tone, icon } = lookOf(line.key);
          const words = (
            <>
              {icon && <Icon name={icon} />}
              <span>{line.text}</span>
            </>
          );
          return line === headline ? (
            <h2 key={i} className={s.line} data-tone={tone} tabIndex={-1} data-read>
              {words}
            </h2>
          ) : (
            <p key={i} className={s.line} data-tone={tone} data-read>
              {words}
            </p>
          );
        })}
        {hint && (
          <p className={s.hint} data-read>
            {t(`hint.${hint}` as TextKey)}
          </p>
        )}
      </div>
      {isTrick && (
        <div className="row actions">
          <a className="btn primary" href="tel:1930">
            {t("button.call", { number: "1930" })}
          </a>
        </div>
      )}
      {!inDistress && children}
      {inDistress && (
        <div className="row actions">
          <a className="btn primary" href="tel:14416">
            {t("button.call", { number: "14416" })}
          </a>
          <a className="btn secondary" href="tel:112">
            {t("button.call", { number: "112" })}
          </a>
        </div>
      )}
      {done && (
        <div className="row actions">
          <OfficialPage link={official} kind="primary" />
          <Button
            kind="secondary"
            icon="bell"
            aria-expanded={showReminder}
            onClick={() => setShowReminder((prev) => !prev)}
            data-read
          >
            {t("button.remind_me")}
          </Button>
          <Button kind="secondary" icon="print" href="/slip" data-read>
            {t("button.print_slip")}
          </Button>
        </div>
      )}
      {journey.plan !== null && !inDistress && (done || showReminder) && (
        <RemindMeCard journey={{ ...journey, plan: journey.plan }} />
      )}
      {journey.plan !== null && !done && !inDistress && !showReminder && (
        <div className="row actions" style={{ marginTop: "0.4rem" }}>
          <Button
            kind="quiet"
            icon="bell"
            onClick={() => setShowReminder(true)}
            data-read
          >
            Should I remind you about these dates?
          </Button>
        </div>
      )}
      <div className={s.more}>
        <SourceCards sources={reply.sources} journey={journey} />
        <HowDecided steps={reply.steps} />
      </div>
    </>
  );
}

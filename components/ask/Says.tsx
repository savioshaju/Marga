"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { Icon, type IconName } from "@/components/Icon";
import { OfficialPage } from "@/components/plan/OfficialPage";
import { SourceCards } from "@/components/plan/SourceCards";
import { readNow } from "@/components/ReadAloud";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import type { Line, TurnResult } from "@/lib/agent";
import { HowDecided } from "./HowDecided";
import { Mark } from "./Mark";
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

  useEffect(() => {
    if (seen.current === about) return;
    seen.current = about;
    if (!isReply) return;
    if (!keepKeyboard) box.current!.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    // The person's own words go to the top, with the answer below them.
    const thread = box.current!.closest<HTMLElement>(`.${s.thread}`)!;
    thread.scrollTop = 0;
    const { top, bottom } = thread.getBoundingClientRect();
    if (top < 0 || bottom > innerHeight) thread.scrollIntoView();
    if (aloud) readNow(box.current!);
  }, [about, isReply, keepKeyboard, aloud]);

  return (
    <section className={s.says} data-busy={busy}>
      <Mark busy={busy} />
      <div ref={box} className={s.words} aria-busy={busy}>
        {children}
      </div>
      {busy && (
        <p className={s.thinking} role="status">
          {t("label.thinking")}
        </p>
      )}
    </section>
  );
}

type Look = { tone: "stop" | "good" | "fix" | "plain"; icon: IconName | null };

/** Colour and icon of one sentence. The words always say the same thing as the colour. */
function lookOf(key: string | null): Look {
  if (key?.startsWith("refusal.")) return { tone: "stop", icon: "shield" };
  if (key?.startsWith("error.") || key === "form.warning") return { tone: "stop", icon: "alert" };
  if (key?.startsWith("sign.")) return { tone: "plain", icon: "cross" };
  if (key === "reply.paper_ready" || key === "form.matches_official") return { tone: "good", icon: "check" };
  if (key === "reply.paper_fix" || key === "form.cannot_confirm") return { tone: "fix", icon: "alert" };
  return { tone: "plain", icon: null };
}

/** The last sentence is the question or the result, so it is the headline. A refusal or a warning says the main thing first. */
function headlineOf(lines: Line[]): Line | undefined {
  const last = lines.at(-1);
  return /^(instead|sign)\./.test(last?.key ?? "") ? lines[0] : last;
}

type AnswerProps = {
  now: TurnResult;
  /** The picture of a paper, for someone who is not sure what it looks like. */
  picture: ReactNode;
  /** The ways to answer. */
  children: ReactNode;
};

/** One answer: what Marga says, the ways to answer, and the official lines and steps behind it. */
export function Answer({ now, picture, children }: AnswerProps) {
  const { t } = useWords();
  const { reply, journey, need, lines } = now;
  const headline = headlineOf(lines);

  const hintKey = need.kind === "detail" ? need.ask : null;
  const showKey = need.kind === "document" ? (need.docType === "old_licence" ? "show_licence" : "show_notice") : null;
  const hint = hintKey ?? showKey;
  const done = need.kind === "done" && journey.plan !== null && headline === lines.at(-1);
  const official = journey.plan?.items.find((item) => item.state !== "ready" && item.link)?.link ?? null;

  return (
    <>
      <div role="status">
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
      {picture}
      {children}
      {done && (
        <div className="row actions">
          <OfficialPage link={official} kind="primary" />
          {hasPage("/reminders") && (
            <Button kind="secondary" icon="bell" href="/reminders" data-read>
              {t("button.remind_me")}
            </Button>
          )}
          <Button kind="secondary" icon="print" href="/slip" data-read>
            {t("button.print_slip")}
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

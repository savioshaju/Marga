"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { Icon, type IconName } from "@/components/Icon";
import { SourceCards } from "@/components/plan/SourceCards";
import { readNow } from "@/components/ReadAloud";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import type { Line, TurnResult } from "@/lib/agent";
import { HowDecided } from "./HowDecided";
import s from "./Ask.module.css";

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

/** The last sentence is the question or the result, and it is the headline. A refusal keeps its own order. */
function splitLines(lines: Line[]): { notes: Line[]; main: Line | null } {
  const last = lines.at(-1);
  return last && !last.key?.startsWith("instead.") ? { notes: lines.slice(0, -1), main: last } : { notes: lines, main: null };
}

type Props = {
  now: TurnResult;
  busy: boolean;
  /** Shown instead of the answer while a document waits for "Is this right?". */
  document: ReactNode;
  /** The picture of a paper, for someone who is not sure what it looks like. */
  picture: ReactNode;
  /** True when the person spoke. Then Marga also answers aloud. */
  aloud: boolean;
  children: ReactNode;
  /** Null until the person has said something. */
  onUndo: (() => void) | null;
};

/** What Marga says. There is only one at a time, so nobody has to search a long chat for the next step. */
export function ReplyCard({ now, busy, document, picture, aloud, children, onUndo }: Props) {
  const { t } = useWords();
  const { reply, journey, need, lines } = now;
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const { notes, main } = splitLines(lines);

  // After every answer the keyboard and the screen reader go on from the new question, not from a button that is gone.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    (heading.current ?? box.current)?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "nearest" });
    if (aloud) readNow(box.current!);
  }, [now, document, aloud]);

  const hintKey = need.kind === "detail" ? need.ask : need.kind === "service" ? "what_do_you_need" : null;
  const showKey = need.kind === "document" ? (need.docType === "old_licence" ? "show_licence" : "show_notice") : null;
  const hint = hintKey ?? showKey;
  const done = need.kind === "done" && journey.plan !== null;
  const official = journey.plan?.items.find((item) => item.state !== "ready" && item.link && hasPage(item.link))?.link;

  return (
    <section className={s.bubble} data-busy={busy}>
      <Sunrise key={reply.text} busy={busy} />
      <div ref={box} className={s.inside} tabIndex={-1} aria-busy={busy}>
        {document ?? (
          <div key={reply.text} className={s.words}>
            <div role="status">
              {notes.map((line, i) => {
                const { tone, icon } = lookOf(line.key);
                return (
                  <p key={i} className={s.line} data-tone={tone} data-read>
                    {icon && <Icon name={icon} />}
                    <span>{line.text}</span>
                  </p>
                );
              })}
              {main && (
                <h2 ref={heading} tabIndex={-1} data-read>
                  {main.text}
                </h2>
              )}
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
                {official && (
                  <Button kind="primary" icon="open" href={official} data-read>
                    {t("button.open_official_page")}
                  </Button>
                )}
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
            <SourceCards sources={reply.sources} journey={journey} />
          </div>
        )}
      </div>
      {!document && onUndo && (
        <footer className={s.foot}>
          <HowDecided steps={reply.steps} />
          <Button kind="quiet" icon="undo" onClick={onUndo}>
            {t("button.change_answer")}
          </Button>
        </footer>
      )}
    </section>
  );
}

/** The sun of our logo comes up behind the card with every answer. While Marga works, its rays take turns. */
export function Sunrise({ busy }: { busy: boolean }) {
  return (
    <svg className={s.sunrise} data-busy={busy} viewBox="0 0 104 40" aria-hidden="true" focusable="false">
      <g stroke="var(--sun)" strokeWidth="6.6" strokeLinecap="round">
        <path d="m14.2 27.6 12 5.4" />
        <path d="m29.6 10.6 7 11" />
        <path d="M51.8 3.6v13" />
        <path d="m74.2 10.6-7 11" />
        <path d="m89.6 27.6-12 5.4" />
      </g>
      <path fill="var(--sun)" d="M30 41a22 22 0 0 1 43.6 0z" />
    </svg>
  );
}

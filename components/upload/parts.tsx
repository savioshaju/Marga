"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import s from "./Upload.module.css";

/** Why a file could not be taken, in the reader's words. The reading code gives its reasons in English. */
export function explain(error: unknown, otherwise: TextKey = "error.file_failed"): TextKey {
  const why = error instanceof Error ? error.message : "";
  if (/too (large|big)|maximum/i.test(why)) return "error.file_too_big";
  if (/unsupported|only pdf/i.test(why)) return "error.file_type";
  return otherwise;
}

const steps = ["label.step_choose", "label.step_check", "label.step_confirm"] as const;

/** Where someone is on the way from a file to an answer. 3 means every step is done. */
export function Steps({ at }: { at: number }) {
  const { t } = useWords();
  return (
    <ol className={s.steps}>
      {steps.map((step, i) => (
        <li key={step} data-state={i < at ? "done" : i === at ? "now" : "next"} aria-current={i === at ? "step" : undefined}>
          {t(step)}
        </li>
      ))}
    </ol>
  );
}

/** What Marga is doing now, with a bar that keeps moving until it is done. */
export function Working({ status }: { status: TextKey }) {
  const { t } = useWords();
  return (
    <div className={s.working} role="status" aria-live="polite">
      <span>{t(status)}</span>
      <i aria-hidden="true" />
    </div>
  );
}

export function Problem({ error }: { error: TextKey }) {
  const { t } = useWords();
  return (
    <p className={s.problem} role="alert">
      <Icon name="alert" />
      <span>{t(error)}</span>
    </p>
  );
}

const privateKinds = ["aadhaar", "otp", "password", "qr_code"];

type PreviewProps = {
  /** The picture with its private numbers already covered. Null for a PDF that is read as text. */
  picture: string | null;
  hidden: string[];
  busy: boolean;
  status: TextKey | "";
  onRead: () => void;
  onCancel: () => void;
};

/** What will be sent, shown before anything is sent. A line of light passes over it while it is read. */
export function Preview({ picture, hidden, busy, status, onRead, onCancel }: PreviewProps) {
  const { t } = useWords();
  return (
    <div className={s.preview}>
      {hidden.length > 0 && (
        <div className={s.hidden}>
          <Icon name="shield" />
          <span>{t("label.hidden_for_you")}</span>
          {hidden.map((kind) => (
            <b key={kind}>{privateKinds.includes(kind) ? t(`label.private.${kind}` as TextKey) : kind}</b>
          ))}
        </div>
      )}
      <div className={s.shown} data-busy={busy} data-empty={!picture}>
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture} alt={t("label.your_document")} />
        ) : (
          <Icon name="file" />
        )}
      </div>
      {status ? <Working status={status} /> : <p className={s.check}>{t("label.check_hidden")}</p>}
      <div className="row actions">
        <Button kind="primary" icon="check" disabled={busy} onClick={onRead}>
          {t("button.read_it")}
        </Button>
        <Button kind="secondary" icon="cross" disabled={busy} onClick={onCancel}>
          {t("button.cancel")}
        </Button>
      </div>
    </div>
  );
}

type FraudProps = {
  signs: { sign: string; found: string }[];
  children: ReactNode;
};

/** A form with signs of fraud: the warning first, then each sign with the words that gave it away. */
export function Fraud({ signs, children }: FraudProps) {
  const { t } = useWords();
  return (
    <section className={s.fraud} role="alert">
      <h2 data-read>
        <Icon name="alert" />
        <span>{t("form.warning")}</span>
      </h2>
      <ul>
        {signs.map((one, i) => (
          <li key={i}>
            <Icon name="cross" />
            <span>
              {t(`sign.${one.sign}` as TextKey)}
              <q>{one.found}</q>
            </span>
          </li>
        ))}
      </ul>
      <div className="row actions">{children}</div>
    </section>
  );
}

type OutcomeProps = {
  tone: "good" | "fix" | "ask";
  title: string;
  lines?: string[];
  children: ReactNode;
};

/** How a paper did: a large sign that draws itself, then what it means and what to do. */
export function Outcome({ tone, title, lines = [], children }: OutcomeProps) {
  return (
    <section className={s.outcome} data-tone={tone}>
      <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
        <circle pathLength={1} cx="40" cy="40" r="36" />
        {tone === "good" && <path pathLength={1} d="M24 42l11 11 22-24" />}
        {tone === "fix" && <path pathLength={1} d="M40 22v24M40 57v1" />}
        {tone === "ask" && <path pathLength={1} d="M30 31a10 10 0 1 1 14 9c-3 2-4 3-4 7M40 58v1" />}
      </svg>
      <h2 data-read>{title}</h2>
      {lines.map((line) => (
        <p key={line} data-read>
          {line}
        </p>
      ))}
      <div className="row actions">{children}</div>
    </section>
  );
}

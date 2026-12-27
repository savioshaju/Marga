"use client";

import { useWords } from "@/components/words/WordsProvider";
import type { Reading } from "@/lib/agent/parts";
import s from "./SampleDocument.module.css";

type Props = {
  reading: Reading;
  /** Marks the lines that a detail was read from, as with a highlighter pen. */
  marked?: boolean;
  /** While checking a detail, draw attention to just its original line. */
  active?: string | null;
};

/** The heading of a notice. A notice about a licence is not the licence itself. */
export const noticeHeading = (text: string) =>
  text.split("\n").slice(0, 6).map((line) => line.trim()).find((line) => line.length <= 80 && /\bnotice\b|അറിയിപ്പ്|सूचना/i.test(line));

/**
 * Draws a document from its own words. An invented one is stamped SAMPLE, in the reader's language.
 * Every size is in em, so a small font size gives a small picture of the same document.
 */
export function SampleDocument({ reading, marked = false, active }: Props) {
  const { t } = useWords();
  const { docType, docLang, text, readable, details, pages } = reading;
  const rawLines = text.split("\n");
  const page2Index = rawLines.findIndex((line) => /^\s*\[Page\s+2\]/i.test(line));
  const firstPageLines = page2Index > 0 ? rawLines.slice(0, page2Index) : rawLines;
  const maxPreviewLines = 12;
  const isTruncated = firstPageLines.length > maxPreviewLines || pages > 1;
  const [title = "", ...lines] = firstPageLines.slice(0, maxPreviewLines);
  const isCard = (docType === "old_licence" || docType === "ration_card") && !noticeHeading(text);
  const isForm = docType.startsWith("form_") || docType === "other_form";
  const mark = (line: string) =>
    marked && details.some((detail) => detail.original === line)
      ? <mark data-muted={!!active && active !== line}>{line}</mark>
      : line;

  if (docType === "photo") {
    return (
      <div className={`${s.paper} ${s.photo}`} aria-hidden="true">
        <Portrait />
      </div>
    );
  }
  return (
    <figure className={`${s.paper} ${isCard ? s.card : isForm ? s.form : ""}`} data-blurred={!readable}>
      {reading.isSample && <figcaption className={s.stamp}>{t("label.sample")}</figcaption>}
      <div className={s.words} lang={docLang}>
        {isCard ? <Portrait /> : !isForm && <Seal />}
        {readable ? (
          <>
            <p className={s.title}>{mark(title)}</p>
            {lines.map((line, i) => {
              const isField = isForm && !/[:₹.]|OTP/.test(line) && i > 0;
              return (
                <p key={`${i}-${line}`} className={isField ? s.blank : docType === "scholarship_notice" && i === 0 ? s.name : undefined}>
                  {mark(line)}
                </p>
              );
            })}
            {isTruncated && (
              <p style={{ marginTop: "0.75em", fontSize: "0.82em", opacity: 0.7, fontStyle: "italic" }}>
                {pages > 1 ? `Showing page 1 of ${pages} pages` : "Showing preview of page 1"}
              </p>
            )}
          </>
        ) : (
          <span className={s.smudges}>
            {[70, 90, 82, 94, 60].map((width) => (
              <i key={width} style={{ width: `${width}%` }} />
            ))}
          </span>
        )}
        {(docType === "income_certificate" || docType === "form_1a") && (
          <svg className={s.signature} viewBox="0 0 90 30" aria-hidden="true" focusable="false">
            <path d="M4 22c8-18 14-22 15-12s-7 14-2 9 9-14 13-8-3 12 3 8 6-10 10-6 0 9 6 5 9-8 14-5 8 4 22-3" />
          </svg>
        )}
      </div>
    </figure>
  );
}

/** An office seal that belongs to no real office. */
function Seal() {
  return (
    <svg className={s.seal} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="29" />
      <circle cx="32" cy="32" r="20" />
      <path d="M24 27h16M22 32h20M24 37h16" />
      <path className={s.teeth} d="M32 7.5a24.5 24.5 0 1 1 0 49 24.5 24.5 0 0 1 0-49" />
    </svg>
  );
}

function Portrait() {
  return (
    <svg className={s.portrait} viewBox="0 0 60 72" aria-hidden="true" focusable="false">
      <rect width="60" height="72" rx="4" />
      <circle cx="30" cy="27" r="12" />
      <path d="M8 72c0-18 8-27 22-27s22 9 22 27z" />
    </svg>
  );
}

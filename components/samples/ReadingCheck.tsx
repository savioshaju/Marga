"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import type { Detail, Reading } from "@/lib/agent/parts";
import { isDay } from "@/lib/planner/dates";
import { SampleDocument } from "./SampleDocument";
import s from "./Samples.module.css";

/** What Marga read, beside the document itself, so a person can see any mistake before it counts. */
export function ReadingCheck({ reading }: { reading: Reading }) {
  const { t, lang } = useWords();
  const day = useDay();
  const [open, setOpen] = useState<Detail | null>(null);
  const [preview, setPreview] = useState<Detail | null>(null);

  /** A detail that was not found is said in words, see below. */
  function inWords({ name, value }: Detail): string {
    if (Array.isArray(value)) {
      return name === "papers" ? value.map((paper) => t(`paper.${paper}` as TextKey)).join(", ") : value.join(", ");
    }
    if (typeof value === "number") return value === 0 ? t("reply.no_fee") : t("label.rupees", { rupees: String(value) });
    return isDay(value ?? "") ? day(value!) : value!;
  }
  // The rest is still in the language of the document, so it is marked as such for a screen reader.
  const isOurs = ({ name, value }: Detail) => name === "papers" || typeof value === "number" || isDay(String(value));

  return (
    <div className={s.check}>
      <div className={s.page}>
        <SampleDocument reading={reading} marked active={(preview ?? open)?.original} />
      </div>
      <ul className={s.details}>
        {reading.details
          .filter(({ value }) => value !== null || reading.docType === "scholarship_notice")
          .map((detail) => {
            const expanded = open === detail;
            const value = (
              <span className={s.value} data-read>
                <span>{t(`detail.${detail.name}`)}</span>
                {detail.value === null ||
                (Array.isArray(detail.value) && detail.value.length === 0) ? (
                  <span className={s.missing}>{t("label.not_found")}</span>
                ) : (
                  <b lang={isOurs(detail) ? lang : detail.lang}>{inWords(detail)}</b>
                )}
              </span>
            );
            return (
              <li key={detail.name}>
                {detail.original ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onPointerEnter={(event) => event.pointerType === "mouse" && setPreview(detail)}
                      onPointerLeave={() => setPreview(null)}
                      onFocus={() => setPreview(detail)}
                      onBlur={() => setPreview(null)}
                      onClick={() => {
                        setPreview(null);
                        setOpen(expanded ? null : detail);
                      }}
                    >
                      {value}
                      <Icon name="down" />
                    </button>
                    {expanded && <blockquote lang={detail.lang}>{detail.original}</blockquote>}
                  </>
                ) : value}
              </li>
            );
          })}
      </ul>
    </div>
  );
}

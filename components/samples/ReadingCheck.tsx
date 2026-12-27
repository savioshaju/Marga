"use client";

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
        <SampleDocument reading={reading} marked />
      </div>
      <dl className={s.details}>
        {reading.details
          .filter(({ value }) => value !== null || reading.docType === "scholarship_notice")
          .map((detail) => (
            <div key={detail.name} data-read>
              <dt>{t(`detail.${detail.name}`)}</dt>
              {detail.value === null ? (
                <dd className={s.missing}>{t("label.not_found")}</dd>
              ) : (
                <dd className={isOurs(detail) ? undefined : "scripts"} lang={isOurs(detail) ? lang : detail.lang}>
                  {inWords(detail)}
                </dd>
              )}
            </div>
          ))}
      </dl>
    </div>
  );
}

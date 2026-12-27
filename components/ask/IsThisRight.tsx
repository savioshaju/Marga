"use client";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { ReadingCheck } from "@/components/samples/ReadingCheck";
import { noticeHeading } from "@/components/samples/SampleDocument";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import type { Reading } from "@/lib/agent/parts";
import s from "./Ask.module.css";

type Props = {
  reading: Reading;
  /** The paper was read a second time, after "No". */
  checked?: boolean;
  onYes: () => void;
  onNo: () => void;
};

/**
 * What the paper is, in its own words when it has a heading. Otherwise by the kind Marga took it for,
 * and for a kind it does not know, by the first line on the page.
 */
function nameOf(reading: Reading, t: (key: TextKey) => string): { name: string; lang?: string } | null {
  const printed = ["form_name", "title"]
    .map((wanted) => reading.details.find((detail) => detail.name === wanted)?.value)
    .find((value): value is string => typeof value === "string" && value.trim() !== "");
  const announced = printed ?? noticeHeading(reading.text);
  if (announced) return { name: announced.trim(), lang: reading.docLang };
  const kind = reading.docType;
  if (kind !== "unknown" && kind !== "other_form" && kind !== "scholarship_notice") return { name: t(`paper.${kind}` as TextKey) };
  const heading = reading.text.split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith("[Page"));
  return heading && heading.length <= 80 ? { name: heading, lang: reading.docLang } : null;
}

/** Nothing from a document counts before the person has said that it was read correctly. */
export function IsThisRight({ reading, checked, onYes, onNo }: Props) {
  const { t } = useWords();
  const paper = nameOf(reading, t);
  // The name may be in another language than the sentence around it, so it is marked for a screen reader.
  const [before, after = ""] = t("reply.form_is", { name: "\u0000" }).split("\u0000");
  return (
    <>
      {checked && (
        <p className="note" role="status" data-read>
          {t("hint.checked_again")}
        </p>
      )}
      <div className={s.reviewHeader}>
        <p className={s.formIs} data-read>
          <Icon name="file" />
          <span>
            {paper ? (
              <>
                {before}
                <b lang={paper.lang}>{paper.name}</b>
                {after}
              </>
            ) : (
              t("reply.form_unknown")
            )}
          </span>
        </p>
        <h2 tabIndex={-1} data-read>
          {t("question.is_this_right")}
        </h2>
        {/* Upload already has its own progress indicator. */}
        <ol className={s.reviewSteps}>
          {(["label.step_choose", "label.step_check", "label.step_confirm"] as const).map((key, i) => (
            <li key={key} aria-current={i === 2 ? "step" : undefined}>
              <span aria-hidden="true">{i === 2 ? 3 : <Icon name="check" />}</span>
              {t(key)}
            </li>
          ))}
        </ol>
        <p className={s.hint} data-read>
          {t("hint.is_this_right")}
        </p>
      </div>
      <div className={s.reviewBody}>
        <ReadingCheck reading={reading} />
      </div>
      <div className={s.reviewActions}>
        <Button kind="primary" icon="check" onClick={onYes} data-read>
          {t("button.this_is_right")}
        </Button>
        <Button kind="secondary" icon="cross" onClick={onNo} data-read>
          {t("button.this_is_wrong")}
        </Button>
      </div>
    </>
  );
}

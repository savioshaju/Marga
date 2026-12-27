"use client";

import type { CSSProperties } from "react";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { languages } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import type { Reply } from "@/lib/agent/types";
import s from "./Ask.module.css";

const hidden: Record<string, string> = { otp: "OTP", aadhaar: "Aadhaar", password: "Password" };

/** The seven steps behind one answer, and who did each of them. */
export function HowDecided({ steps }: { steps: Reply["steps"] }) {
  const { t } = useWords();
  const nameOf = (code: string) => languages.find((language) => language.code === code.replace("-Latn", ""))?.ownName ?? code;

  function inWords({ step, result }: Reply["steps"][number]): string {
    switch (step) {
      case "mask":
        return result === "none" ? t("label.nothing_hidden") : result.split(" ").map((what) => hidden[what]).join(", ");
      case "language":
      case "write":
        return nameOf(result);
      case "service":
        return result === "none" ? "–" : t(`service.${result}` as TextKey);
      case "sources":
        return result === "none" ? "–" : t("label.lines_found", { count: String(result.split(" ").length) });
      case "move":
        return t(`move.${result}` as TextKey);
      case "verify":
        return t("label.passed");
    }
  }

  return (
    <details className={s.how}>
      <summary>
        <span>{t("label.how_decided")}</span>
        <Icon name="down" />
      </summary>
      <ol>
        {steps.map((one, i) => (
          <li key={one.step} style={{ "--at": i } as CSSProperties}>
            <Icon name="check" />
            <span>
              {t(`step.${one.step}`)}: <b>{inWords(one)}</b>
              {one.retrievalInfo && <small> · {one.retrievalInfo}</small>}
            </span>
            <small>{one.by === "code" ? t("label.by_code") : t("label.by_ai")}</small>
          </li>
        ))}
      </ol>
    </details>
  );
}

"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import { PageFrame } from "./PageFrame";
import { useWords } from "./words/WordsProvider";

/** Shown at every address that has no page yet, so no button on the site ever leads to a blank screen. */
export function NotReady({ children }: { children?: ReactNode }) {
  const { t } = useWords();
  return (
    <PageFrame title={t("page.missing_title")}>
      {children}
      <p data-read>{t("page.missing_text")}</p>
      <div className="row actions" style={{ marginTop: "2rem" }}>
        <Button kind="primary" icon="mic" href="/ask">
          {t("page.ask_title")}
        </Button>
        <Button kind="secondary" href="/proof">
          {t("button.try_sample")}
        </Button>
        <Button kind="quiet" icon="home" href="/">
          {t("button.back_home")}
        </Button>
      </div>
    </PageFrame>
  );
}

"use client";

import type { ReactNode } from "react";
import { Village } from "./ask/Village";
import { Button } from "./Button";
import { PageFrame } from "./PageFrame";
import { useWords } from "./words/WordsProvider";
import s from "./NotReady.module.css";

/** Shown at every address that has no page yet, so no button on the site ever leads to a blank screen. */
export function NotReady({ children }: { children?: ReactNode }) {
  const { t } = useWords();
  return (
    <PageFrame>
      <div className={s.page}>
        <div className={s.words}>
          <h1 data-read>{t("page.missing_title")}</h1>
          {children}
          <p data-read>{t("page.missing_text")}</p>
          <div className="row actions">
            <Button kind="primary" icon="mic" href="/ask">
              {t("page.ask_title")}
            </Button>
            <Button kind="secondary" icon="file" href="/proof">
              {t("button.try_sample")}
            </Button>
            <Button kind="quiet" icon="home" href="/">
              {t("button.back_home")}
            </Button>
          </div>
        </div>
        {/* Our village from the ask page, so that even a dead end looks like the way onwards. */}
        <div className={s.ground}>
          <Village />
        </div>
      </div>
    </PageFrame>
  );
}

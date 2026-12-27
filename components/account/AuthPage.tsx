"use client";

import { Button } from "@/components/Button";
import { Scene } from "@/components/landing/Scene";
import { PageFrame } from "@/components/PageFrame";
import { useWords } from "@/components/words/WordsProvider";
import { AuthCard, type AuthMode } from "./AuthCard";
import s from "./Auth.module.css";

/** Log in and sign up on their own pages: our picture on one side, the card on the other. */
export function AuthPage({ mode }: { mode: AuthMode }) {
  const { t } = useWords();
  return (
    <PageFrame>
      <div className={s.page}>
        {/* A large screen has room for the woman of the landing page, with her sun, palms and words. */}
        <div className={s.art}>
          <div className={s.painting}>
            <Scene pointedAt={null} />
          </div>
          <p data-read>{t("page.landing_title")}</p>
        </div>
        <div className={s.side}>
          <Button kind="quiet" icon="back" href="/">
            {t("button.back")}
          </Button>
          <AuthCard initialMode={mode} />
        </div>
      </div>
    </PageFrame>
  );
}

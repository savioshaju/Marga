"use client";

import { useState } from "react";
import { AuthCard, type AuthMode } from "@/components/account/AuthCard";
import type { Lang } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import { AccountButtons } from "./AccountButtons";
import { Headline } from "./Headline";
import { Scene } from "./Scene";
import s from "./Hero.module.css";

export function Hero({ pointedAt }: { pointedAt: Lang | null }) {
  const { t } = useWords();
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [cardMode, setCardMode] = useState<AuthMode>("login");

  const openAuth = (mode: AuthMode) => {
    setCardMode(mode);
    setAuthMode(mode);
  };

  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <div className={s.words} data-auth={authMode !== null}>
        <div className={s.stage}>
          <div className={s.intro} aria-hidden={authMode !== null}>
            <Headline />
            <p className={s.lead} data-read>
              {t("page.landing_text")}
            </p>
            <AccountButtons guest onOpenAuth={openAuth} />
          </div>
          <div className={s.authSlot} aria-hidden={authMode === null}>
            {authMode !== null && (
              <AuthCard
                mode={cardMode}
                onModeChange={(next) => {
                  setCardMode(next);
                  setAuthMode(next);
                }}
                onClose={() => setAuthMode(null)}
              />
            )}
          </div>
        </div>
      </div>
      <div className={s.picture}>
        <Scene pointedAt={pointedAt} />
      </div>
    </section>
  );
}

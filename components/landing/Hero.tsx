"use client";

import { useEffect, useRef, useState } from "react";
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
  const [hasCard, setHasCard] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  const openAuth = (mode: AuthMode) => {
    opener.current = document.activeElement as HTMLElement | null;
    setHasCard(true);
    setCardMode(mode);
    setAuthMode(mode);
  };

  const closeAuth = () => {
    setAuthMode(null);
    // A moment later: at the very start of its return the headline does not count as visible yet.
    setTimeout(() => opener.current?.focus({ preventScroll: true }), 80);
  };

  // The card stays on the page while it leaves, so it can be seen going.
  useEffect(() => {
    if (authMode !== null || !hasCard) return;
    const later = setTimeout(() => setHasCard(false), 500);
    return () => clearTimeout(later);
  }, [authMode, hasCard]);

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
            {hasCard && (
              <AuthCard
                mode={cardMode}
                onModeChange={(next) => {
                  setCardMode(next);
                  setAuthMode(next);
                }}
                onClose={closeAuth}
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

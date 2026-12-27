"use client";

import type { Lang } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import { AccountButtons } from "./AccountButtons";
import { Headline } from "./Headline";
import { Scene } from "./Scene";
import s from "./Hero.module.css";

export function Hero({ pointedAt }: { pointedAt: Lang | null }) {
  const { t } = useWords();
  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <div className={s.words}>
        <Headline />
        <p className={s.lead} data-read>
          {t("page.landing_text")}
        </p>
        <AccountButtons guest />
      </div>
      <div className={s.picture}>
        <Scene pointedAt={pointedAt} />
      </div>
    </section>
  );
}

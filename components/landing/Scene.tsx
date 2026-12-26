"use client";

import type { Lang } from "@/components/words/languages";
import { useWords } from "@/components/words/WordsProvider";
import { Bubble } from "./Bubble";
import s from "./Scene.module.css";

/** The drawing, cut into layers: the sun sets and the moon rises with the theme, and the palms move in the wind. */
export function Scene({ pointedAt }: { pointedAt: Lang | null }) {
  const { t } = useWords();
  return (
    <div className={s.scene} role="img" aria-label={t("label.picture")}>
      <div className={s.sky}>
        <i className={s.stars} />
        <img className={s.sun} src="/art/sun.webp" alt="" width={420} height={420} />
        <img className={s.moon} src="/art/moon.webp" alt="" width={420} height={420} />
      </div>
      <picture>
        <source type="image/avif" srcSet="/art/land-sm.avif 758w, /art/land.avif 1448w" sizes="(min-width: 960px) 55vw, 96vw" />
        <img
          className={s.land}
          src="/art/land.webp"
          srcSet="/art/land-sm.webp 758w, /art/land.webp 1448w"
          sizes="(min-width: 960px) 55vw, 96vw"
          alt=""
          width={1448}
          height={1072}
        />
      </picture>
      <img className={`${s.palm} ${s.palmA}`} src="/art/palm-a.webp" alt="" width={250} height={250} />
      <img className={`${s.palm} ${s.palmB}`} src="/art/palm-b.webp" alt="" width={154} height={144} />
      <img className={`${s.palm} ${s.palmC}`} src="/art/palm-c.webp" alt="" width={285} height={314} />
      <div className={s.house}>
        <img src="/art/house.webp" alt="" width={272} height={122} />
        <i />
        <i />
        <i />
        <i />
      </div>
      <img
        className={s.woman}
        src="/art/woman.webp"
        srcSet="/art/woman-sm.webp 618w, /art/woman.webp 1237w"
        sizes="(min-width: 960px) 40vw, 75vw"
        alt=""
        width={1237}
        height={1117}
        fetchPriority="high"
      />
      <svg className={s.marker} viewBox="0 0 1712 1292" aria-hidden="true" focusable="false">
        <path pathLength="1" d="M1052 1054 1260 1050" />
      </svg>
      <Bubble pointedAt={pointedAt} />
    </div>
  );
}

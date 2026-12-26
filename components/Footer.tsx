"use client";

import { Icon } from "./Icon";
import { useWords } from "./words/WordsProvider";
import s from "./Footer.module.css";

export function Footer() {
  const { t } = useWords();
  return (
    <footer className={`shell ${s.footer}`}>
      <p className={s.safety} data-read>
        <Icon name="shield" />
        <span>{t("page.safety")}</span>
      </p>
      <p className={s.note}>{t("page.not_government")}</p>
    </footer>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { useWords } from "./words/WordsProvider";
import s from "./Footer.module.css";

export function Footer() {
  const { t } = useWords();
  // The card for logging in says the same at its own foot.
  const inCard = ["/login", "/signup"].includes(usePathname());
  return (
    <footer className={`shell ${s.footer}`}>
      {!inCard && (
        <p className={s.safety} data-read>
          <Icon name="shield" />
          <span>{t("page.never_ask")}</span>
        </p>
      )}
      <p className={s.note}>{t("page.not_government")}</p>
    </footer>
  );
}

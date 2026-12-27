"use client";

import { Icon } from "./Icon";
import { switchTheme, useTheme } from "./preferences";
import { useWords } from "./words/WordsProvider";
import s from "./Header.module.css";

/** A day and night switch. Its look follows the theme on <html>, so it is right before any script has run. */
export function ThemeButton() {
  const { t } = useWords();
  const dark = useTheme() === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t("button.dark_mode")}
      title={t("button.dark_mode")}
      className="btn"
      onClick={(event) => switchTheme(dark ? "light" : "dark", event.currentTarget)}
    >
      <span className={s.sky}>
        <span className={s.knob}>
          <Icon name="sun" />
          <Icon name="moon" />
        </span>
      </span>
    </button>
  );
}

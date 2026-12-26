"use client";

import { useId } from "react";
import { setTextSize, useTextSize, type TextSize } from "./preferences";
import { usePanel } from "./usePanel";
import type { TextKey } from "./words/files";
import { useWords } from "./words/WordsProvider";
import s from "./Header.module.css";

const sizes: { size: TextSize; label: TextKey }[] = [
  { size: "normal", label: "label.size_normal" },
  { size: "large", label: "label.size_large" },
  { size: "largest", label: "label.size_largest" },
];

/** Three text sizes. The page changes at once, so people can see which one suits them. */
export function TextSizePicker() {
  const { t } = useWords();
  const { open, setOpen, box, opener } = usePanel();
  const current = useTextSize();
  const name = useId();

  return (
    <div ref={box} className={s.picker}>
      <button ref={opener} type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={s.letters} aria-hidden="true">
          Aa
        </span>
        <span>{t("button.text_size")}</span>
      </button>
      {open && (
        <fieldset className={`${s.panel} ${s.sizes}`}>
          <legend className="hidden-text">{t("button.text_size")}</legend>
          {sizes.map(({ size, label }) => (
            <label key={size}>
              <input type="radio" name={name} checked={size === current} onChange={() => setTextSize(size)} />
              <span className={s.sample} data-size={size} aria-hidden="true">
                Aa
              </span>
              <span>{t(label)}</span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

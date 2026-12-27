"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import s from "./Upload.module.css";

type Props = {
  /** Which files the chooser offers. */
  accept: string;
  busy?: boolean;
  /** A lower box, for inside a window. */
  compact?: boolean;
  id?: string;
  onFile: (file: File) => void;
};

/** One large place to give a file: tap it, or drag a file onto it. On a phone, tapping offers the camera. */
export function FileDrop({ accept, busy = false, compact = false, id, onFile }: Props) {
  const { t } = useWords();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <>
      <button
        type="button"
        className={s.drop}
        data-over={over}
        data-compact={compact}
        disabled={busy}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          const file = event.dataTransfer.files[0];
          if (file && !busy) onFile(file);
        }}
      >
        {/* A paper with a camera on its corner. */}
        <span className={s.art} aria-hidden="true">
          <svg viewBox="0 0 64 80" focusable="false">
            <path className={s.page} d="M6 3h37l15 15v56a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" />
            <path className={s.fold} d="M43 3v15h15" />
            <path className={s.ink} d="M13 28h24M13 40h36M13 50h30M13 60h34" />
          </svg>
          <span className={s.badge}>
            <Icon name="camera" />
          </span>
        </span>
        <span className={s.words}>
          <strong>{t(over ? "label.drop_here" : "label.drop_title")}</strong>
          <span>{t("label.file_kinds")}</span>
        </span>
      </button>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

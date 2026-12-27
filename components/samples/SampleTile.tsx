"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { SampleDocument } from "./SampleDocument";
import { useSample } from "./useSample";
import s from "./Samples.module.css";

/** One sample document: a small picture of it and its name. One tap opens it. */
export function SampleTile({ id, onOpen, children }: { id: string; onOpen: () => void; children?: ReactNode }) {
  const { t } = useWords();
  const reading = useSample(id);
  return (
    <button type="button" className={s.tile} data-kind={reading?.docType} onClick={onOpen}>
      <span className={s.picture} aria-hidden="true">
        {reading && <SampleDocument reading={reading} />}
      </span>
      <span className={s.name}>
        <span data-read>{t(`sample.${id.slice(-2)}` as TextKey)}</span>
        <Icon name="forward" />
        {children}
      </span>
    </button>
  );
}

"use client";

import { useState } from "react";
import type { Lang } from "@/components/words/languages";
import { Hero } from "./Hero";
import { LanguageRow } from "./LanguageRow";

/** The first screen. Pointing at a language lets the woman in the picture ask her question in it. */
export function Welcome() {
  const [pointedAt, setPointedAt] = useState<Lang | null>(null);
  return (
    <>
      <Hero pointedAt={pointedAt} />
      <LanguageRow onPoint={setPointedAt} />
    </>
  );
}

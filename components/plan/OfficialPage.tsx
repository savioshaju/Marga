"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { useWords } from "@/components/words/WordsProvider";

type Props = { link: string | null; kind?: ComponentProps<typeof Button>["kind"] };

/** Opens the official page of a paper or a rule. Our own sample pages open here, and every other address in a new tab. */
export function OfficialPage({ link, kind }: Props) {
  const { t } = useWords();
  if (!link) return null;
  const isOurs = link.startsWith("/");
  if (isOurs && !hasPage(link)) return null;
  return (
    <Button kind={kind} icon="open" href={link} {...(isOurs ? {} : { target: "_blank", rel: "noopener noreferrer" })} data-read>
      {t("button.open_official_page")}
    </Button>
  );
}

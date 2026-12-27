"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { hasPage } from "@/components/hasPage";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/components/words/files";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import { getSource, type SourceCard } from "@/lib/agent/parts";
import type { Journey } from "@/lib/agent/types";
import s from "./Source.module.css";

/** The official lines behind a step or an answer. Closed at first, so the step itself stays short. */
export function SourceCards({ sources, journey }: { sources: string[]; journey: Journey }) {
  const { t, lang } = useWords();
  const [cards, setCards] = useState<SourceCard[]>([]);
  const list = sources.join(" ");

  useEffect(() => {
    let wanted = true;
    Promise.all(list.split(" ").filter(Boolean).map((source) => getSource(source, journey, lang))).then((found) => {
      if (wanted) setCards(found.filter((card) => card !== null));
    });
    return () => {
      wanted = false;
    };
  }, [list, journey, lang]);

  if (cards.length === 0) return null;
  return (
    <details className={s.sources}>
      <summary>
        <Icon name="shield" />
        <span>{t("label.official_line")}</span>
        {cards.length > 1 && <small>{cards.length}</small>}
        <Icon name="down" className={s.arrow} />
      </summary>
      <ul>
        {cards.map((card) => (
          <li key={card.source}>
            <Source card={card} />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** One official line: its own words, then the reader's language, its status and when it was last checked. */
export function Source({ card }: { card: SourceCard }) {
  const { t } = useWords();
  const day = useDay();
  const { officialLine, officialLang, translation, status, lastChecked, url } = card;
  // A change on the way, or an old check, is said in words before anything else.
  const warning: TextKey | null = card.beingChecked ? "label.being_checked" : card.confirmWithOffice ? "label.confirm_office" : null;
  const isOurs = url?.startsWith("/");

  return (
    <blockquote className={s.source}>
      {warning && <p className={s.warning}>{t(warning)}</p>}
      <p>
        <q className="scripts" lang={officialLang}>
          {officialLine}
        </q>
      </p>
      {translation && <p className={s.translation}>{translation.numbersKept ? translation.text : null}</p>}
      <p className={s.about}>
        <span data-status={status ?? "notice"}>{status ? t(`rule_status.${status}`) : t("label.your_notice")}</span>
        {lastChecked && <span>{t("label.last_checked", { date: day(lastChecked, false) })}</span>}
        {card.isSample && !officialLine.startsWith("SAMPLE") && <span>{t("label.sample")}</span>}
      </p>
      {url && (!isOurs || hasPage(url)) && (
        <Button icon="open" href={url} {...(isOurs ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
          {t("button.open_official_page")}
        </Button>
      )}
    </blockquote>
  );
}

"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { PageFrame } from "@/components/PageFrame";
import { dayInWords } from "@/components/words/dayInWords";
import { fetchLanguage, textFrom, type LanguageFile, type TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney } from "@/lib/agent/journey";
import { getSource, officeLanguage, type SourceCard } from "@/lib/agent/parts";
import { collectRules } from "@/lib/agent/turn";
import type { Journey } from "@/lib/agent/types";
import { todayInIndia } from "@/lib/planner/dates";
import { makePlan } from "@/lib/planner/makePlan";
import type { Plan, PlanItem } from "@/lib/planner/types";
import s from "./Slip.module.css";

type Values = Record<string, string>;
type Ready = { journey: Journey; plan: Plan; office: LanguageFile; lines: Map<string, SourceCard> };

/** One page for the person at the service centre: the plan in the reader's language and in the office's language. */
export function Slip() {
  const { t, lang } = useWords();
  const [ready, setReady] = useState<Ready | "none" | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let wanted = true;
    void (async () => {
      const saved = loadJourney();
      if (!saved?.plan) return setReady("none");
      // An office works by the law of today, so a slip never holds a proposed change.
      const journey = { ...saved, whatIf: [] };
      const today = todayInIndia();
      const plan = makePlan(journey, await collectRules(journey, today), today);
      const office = await fetchLanguage(officeLanguage[plan.place]);
      const cards = await Promise.all(plan.items.map((item) => getSource(item.sources[0], journey, office.lang)));
      const lines = new Map(cards.flatMap((card, i) => (card ? [[plan.items[i].paper, card] as const] : [])));
      if (wanted) setReady({ journey, plan, office, lines });
    })().catch(() => wanted && setReady("failed"));
    return () => {
      wanted = false;
    };
  }, [attempt]);

  return (
    <PageFrame title={t("page.slip_title")} back="/ask" wide={ready !== "none" && ready !== "failed"}>
      {ready === null && <p role="status">{t("label.thinking")}</p>}
      {ready === "failed" && (
        <>
          <p className="field-error" role="alert">{t("error.went_wrong")}</p>
          <div className={`row actions ${s.first}`}>
            <Button
              kind="primary"
              onClick={() => {
                setReady(null);
                setAttempt((value) => value + 1);
              }}
            >
              {t("button.retry")}
            </Button>
          </div>
        </>
      )}
      {ready === "none" && (
        <>
          <p data-read>{t("page.slip_none")}</p>
          <div className={`row actions ${s.first}`}>
            <Button kind="primary" href="/ask" data-read>
              {t("page.ask_title")}
            </Button>
          </div>
        </>
      )}
      {ready && typeof ready === "object" && (
        <>
          <p className="no-print" data-read>
            {t("page.slip_text")}
          </p>
          <div className={`row actions no-print ${s.first}`}>
            <Button kind="primary" icon="print" onClick={() => window.print()} data-read>
              {t("button.print")}
            </Button>
          </div>
          <picture className={`no-print ${s.counter}`}>
            <source type="image/avif" srcSet="/art/service-centre.avif" />
            <img src="/art/service-centre.webp" alt="" width={1080} height={810} loading="lazy" />
          </picture>
          <Paper {...ready} lang={lang} t={t} />
        </>
      )}
    </PageFrame>
  );
}

function Paper({ plan, office, lines, lang, t }: Ready & { lang: string; t: (key: TextKey, values?: Values) => string }) {
  const theirs = (key: TextKey, values?: Values) => textFrom(office, key, values);
  const isSame = office.lang === lang;

  /** The same words twice: first for the person, then for the office. Once is enough when both read the same language. */
  function Both({ say }: { say: (words: (key: TextKey, values?: Values) => string) => ReactNode }) {
    return (
      <>
        <span lang={lang}>{say(t)}</span>
        {!isSame && (
          <span className={s.office} lang={office.lang}>
            {say(theirs)}
          </span>
        )}
      </>
    );
  }
  const day = (date: string) => (words: (key: TextKey) => string) =>
    dayInWords(date, words("date.months"), words("date.weekdays"));

  /** What the office can do for this paper, or that it is ready. */
  function Where({ item }: { item: PlanItem }) {
    if (item.state === "ready" || !item.lastSafeDay) return <>–</>;
    return (
      <>
        <Both say={day(item.lastSafeDay)} />
        {item.getFrom && <span className={s.small}>{item.getFrom}</span>}
      </>
    );
  }

  return (
    <article className={s.paper}>
      <header>
        <span className={s.brand}>
          <Logo />
          Marga
        </span>
        <p>
          <Both say={(words) => words("page.slip_title")} />
        </p>
      </header>

      <dl className={s.facts}>
        <div>
          <dt>
            <Both say={(words) => words(`service.${plan.service}`)} />
          </dt>
          <dd>
            <Both say={(words) => words(`place.${plan.place}`)} />
          </dd>
        </div>
        <div>
          <dt>
            <Both say={(words) => words(`needed_by.${plan.neededByWhy}`)} />
          </dt>
          <dd>
            <Both say={day(plan.neededBy)} />
          </dd>
        </div>
        {plan.service === "licence_renewal" && (
          <div>
            <dt>
              <Both say={(words) => words("label.driving_test")} />
            </dt>
            <dd>
              <Both say={(words) => words(plan.testNeeded ? "label.test_needed" : "label.test_not_needed")} />
            </dd>
          </div>
        )}
      </dl>

      <table>
        <thead>
          <tr>
            <th scope="col">
              <Both say={(words) => words("detail.papers")} />
            </th>
            <th scope="col">
              <Both say={(words) => words("label.state")} />
            </th>
            <th scope="col">
              <Both say={(words) => words("label.last_safe_day")} />
            </th>
          </tr>
        </thead>
        <tbody>
          {plan.items.map((item) => {
            const line = lines.get(item.paper);
            return (
              <tr key={item.paper}>
                <th scope="row">
                  <Both say={(words) => words(`paper.${item.paper}`)} />
                  {line && (
                    <q className={s.small} lang={line.officialLang}>
                      {line.officialLine}
                    </q>
                  )}
                </th>
                <td data-label={t("label.state")}>
                  <Both say={(words) => words(`state.${item.state}`)} />
                </td>
                <td data-label={t("label.last_safe_day")}>
                  <Where item={item} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <footer>
        <p>
          <Both say={(words) => words("label.not_submit")} />
        </p>
        <p>
          <Both say={(words) => words("label.made_on", { date: dayInWords(plan.madeOn, words("date.months")) })} />
        </p>
      </footer>
    </article>
  );
}

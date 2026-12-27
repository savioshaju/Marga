"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { PageFrame } from "@/components/PageFrame";
import { dayInWords } from "@/components/words/dayInWords";
import type { TextKey } from "@/components/words/files";
import { useWords } from "@/components/words/WordsProvider";
import { loadJourney } from "@/lib/agent/journey";
import { getSource, type SourceCard } from "@/lib/agent/parts";
import { collectRules } from "@/lib/agent/turn";
import type { Journey } from "@/lib/agent/types";
import { todayInIndia } from "@/lib/planner/dates";
import { makePlan } from "@/lib/planner/makePlan";
import type { Plan } from "@/lib/planner/types";
import { downloadSlip } from "./download";
import s from "./Slip.module.css";
import { Together } from "./Together";

type Ready = { journey: Journey; plan: Plan; lines: Map<string, SourceCard> };
type Words = { lang: string; t: (key: TextKey, values?: Record<string, string>) => string };

/** One page for the person at the service centre: the plan, in the language chosen for the website. */
export function Slip() {
  const { t, lang } = useWords();
  const [ready, setReady] = useState<Ready | "none" | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const paper = useRef<HTMLElement>(null);

  async function download() {
    if (!paper.current) return;
    setSaving(true);
    // If this browser cannot make the file, printing still can: it offers "Save as PDF".
    await downloadSlip(paper.current, "marga-slip.pdf").catch(() => window.print());
    setSaving(false);
  }

  useEffect(() => {
    let wanted = true;
    void (async () => {
      const saved = loadJourney();
      if (!saved?.plan) return setReady("none");
      // An office works by the law of today, so a slip never holds a proposed change.
      const journey = { ...saved, whatIf: [] };
      const today = todayInIndia();
      const plan = makePlan(journey, await collectRules(journey, today), today);
      // The official line is quoted as the office wrote it, so the language asked for here changes nothing on the slip.
      const cards = await Promise.all(plan.items.map((item) => getSource(item.sources[0], journey, journey.lang)));
      const lines = new Map(cards.flatMap((card, i) => (card ? [[plan.items[i].paper, card] as const] : [])));
      if (wanted) setReady({ journey, plan, lines });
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
          <div className={`no-print ${s.counter}`}>
            <div>
              <Together />
            </div>
          </div>
          {/* The slip scrolls inside its own box, so however long it is, its buttons stay in reach. */}
          <div className={s.viewer}>
            <div className={s.box} tabIndex={0} role="region" aria-label={t("page.slip_title")}>
              <Paper {...ready} lang={lang} t={t} ref={paper} />
            </div>
            <div className={`row actions no-print ${s.bar}`}>
              <Button kind="primary" icon="download" onClick={() => void download()} disabled={saving} aria-busy={saving} data-read>
                {t("button.download_form")}
              </Button>
            </div>
          </div>
        </>
      )}
    </PageFrame>
  );
}

function Paper({ plan, lines, lang, t, ref }: Ready & Words & { ref: Ref<HTMLElement> }) {
  /** A date short enough to be read at a glance, such as "26 Jan 2027". */
  const day = (date: string) =>
    lang === "en"
      ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
          new Date(date),
        )
      : dayInWords(date, t("date.months"));

  return (
    <article className={s.paper} ref={ref} lang={lang}>
      <header>
        <span className={s.brand}>
          <Logo />
          Marga
        </span>
        <p>{t("page.slip_title")}</p>
      </header>

      <dl className={s.facts}>
        <div>
          <dt>{t(`service.${plan.service}`)}</dt>
          <dd>{t(`place.${plan.place}`)}</dd>
        </div>
        <div>
          <dt>{t(`needed_by.${plan.neededByWhy}`)}</dt>
          <dd className={s.big}>{day(plan.neededBy)}</dd>
        </div>
        {plan.service === "licence_renewal" && (
          <div>
            <dt>{t("label.driving_test")}</dt>
            <dd className={s.big}>{t(plan.testNeeded ? "label.test_needed" : "label.test_not_needed")}</dd>
          </div>
        )}
      </dl>

      <table>
        <thead>
          <tr>
            <th scope="col">{t("detail.papers")}</th>
            <th scope="col">{t("label.state")}</th>
            <th scope="col">{t("label.last_safe_day")}</th>
          </tr>
        </thead>
        <tbody>
          {plan.items.map((item) => (
            <tr key={item.paper}>
              <th scope="row">{t(`paper.${item.paper}`)}</th>
              <td data-label={t("label.state")}>
                <span className={s.pill} data-state={item.state}>
                  {t(`state.${item.state}`)}
                </span>
              </td>
              <td data-label={t("label.last_safe_day")}>
                {/* What the office can do for this paper, or that it is ready. */}
                {item.state === "ready" || !item.lastSafeDay ? (
                  "–"
                ) : (
                  <>
                    <span>{day(item.lastSafeDay)}</span>
                    {item.getFrom && <span className={s.small}>{item.getFrom}</span>}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {lines.size > 0 && (
        <ul className={s.sources}>
          {plan.items.map((item) => {
            const line = lines.get(item.paper);
            return (
              line && (
                <li key={item.paper}>
                  <b>{t(`paper.${item.paper}`)}:</b> <q lang={line.officialLang}>{line.officialLine}</q>
                </li>
              )
            );
          })}
        </ul>
      )}

      <footer>
        <p>{t("label.not_submit")}</p>
        <p>{t("label.made_on", { date: dayInWords(plan.madeOn, t("date.months")) })}</p>
      </footer>
    </article>
  );
}

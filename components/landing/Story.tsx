"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { Milestone, Road } from "@/components/path/Path";
import p from "@/components/path/Path.module.css";
import { useWords } from "@/components/words/WordsProvider";
import { AccountButtons } from "./AccountButtons";
import { CountBack } from "./CountBack";
import { noticeFor, type SampleNotice } from "./sampleNotice";
import s from "./Story.module.css";

const stops = 4; // three milestones and the sunrise at the end

/** How many stops of the path have come into view. Before that is known, all of them count, so nothing is ever hidden. */
function useReached() {
  const path = useRef<HTMLDivElement>(null);
  const [reached, setReached] = useState(stops);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const places = [...path.current!.querySelectorAll("[data-stop]")];
    const seen = (place: Element) => place.getBoundingClientRect().top < innerHeight * 0.72;
    setReached(places.filter(seen).length);

    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setReached((now) => Math.max(now, places.indexOf(entry.target) + 1));
        }
      },
      { rootMargin: "0px 0px -28% 0px" },
    );
    places.forEach((place) => watcher.observe(place));
    return () => watcher.disconnect();
  }, []);

  return { path, reached };
}

/** Marga means path. This one runs from a sample notice, past three milestones, to the reader's own first step. */
export function Story() {
  const { t, lang } = useWords();
  const { path, reached } = useReached();
  const notice = noticeFor(lang);

  return (
    <section className={s.story} aria-labelledby="story-title">
      <div className={s.intro}>
        <h2 id="story-title" data-read>
          {t("page.story_title")}
        </h2>
        <p data-read>{t("page.story_text")}</p>
      </div>

      <div className={s.layout}>
        <div className={s.source}>
          <Notice notice={notice} reached={reached} />
          <Button kind="quiet" icon="file" href="/proof" data-read>
            {t("button.try_sample")}
          </Button>
        </div>

        <div ref={path} className={p.path}>
          <ol>
            <li className={p.stop} data-stop data-reached={reached >= 1}>
              <Milestone number={1} />
              <Road to="right" />
              <div className={s.body}>
                <div data-read>
                  <h3>{t("page.story_1_title")}</h3>
                  <p>{t("page.story_1_text")}</p>
                </div>
                <Quote notice={notice} lines={["college", "last"]} />
              </div>
            </li>
            <li className={p.stop} data-stop data-reached={reached >= 2}>
              <Milestone number={2} />
              <Road to="left" />
              <div className={s.body}>
                <div data-read>
                  <h3>{t("page.story_2_title")}</h3>
                  <p>{t("page.story_2_text")}</p>
                </div>
                <Quote notice={notice} lines={["paper"]} />
              </div>
            </li>
            <li className={p.stop} data-stop data-reached={reached >= 3}>
              <Milestone number={3} />
              <Road to="sun" />
              <div className={s.body}>
                <div data-read>
                  <h3>{t("page.story_3_title")}</h3>
                  <p>{t("page.story_3_text")}</p>
                </div>
                <CountBack shown={reached >= 3} />
              </div>
            </li>
          </ol>
          <div className={`${p.stop} ${s.end}`} data-stop data-reached={reached >= 4}>
            <Logo className={s.sunrise} />
            <div className={s.body}>
              <h3 data-read>{t("page.story_end")}</h3>
              <AccountButtons />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * A made-up notice. The lines that an answer comes from are marked as the path reaches that answer,
 * and carry the number of its milestone, as if someone had noted it in the margin.
 */
function Notice({ notice, reached }: { notice: SampleNotice; reached: number }) {
  const { t } = useWords();
  const { lines } = notice;
  return (
    <figure className={s.notice} data-here={reached >= 1}>
      <figcaption className={s.stamp}>{t("label.sample")}</figcaption>
      <div className="scripts" lang={notice.lang}>
        <svg className={s.seal} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <circle cx="32" cy="32" r="29" />
          <circle cx="32" cy="32" r="20" />
          <path d="M24 27h16M22 32h20M24 37h16" />
          <path className={s.teeth} d="M32 7.5a24.5 24.5 0 1 1 0 49 24.5 24.5 0 0 1 0-49" />
        </svg>
        <p className={s.kind}>{notice.kind}</p>
        <p className={s.name}>{notice.title}</p>
        <p>{lines.income}</p>
        <Marked stop={1} on={reached >= 1} lines={[lines.college, lines.last]} />
        <Marked stop={2} on={reached >= 2} lines={[lines.paper]} />
        <p>{lines.fee}</p>
      </div>
    </figure>
  );
}

/** The lines behind one answer: a highlighter over them and that answer's number beside them. */
function Marked({ stop, on, lines }: { stop: number; on: boolean; lines: string[] }) {
  return (
    <div className={s.marked} data-on={on}>
      {/* The number only links the two pictures. The words under each answer repeat the lines. */}
      <span className={s.tag} aria-hidden="true">
        {stop}
      </span>
      {lines.map((line) => (
        <p key={line}>
          <mark data-on={on}>{line}</mark>
        </p>
      ))}
    </div>
  );
}

/** The notice's own words behind an answer, in the notice's own language. */
function Quote({ notice, lines }: { notice: SampleNotice; lines: (keyof SampleNotice["lines"])[] }) {
  const { t } = useWords();
  return (
    <blockquote className={s.quote}>
      <span>{t("page.story_from")}</span>
      {lines.map((line) => (
        <q key={line} className="scripts" lang={notice.lang}>
          {notice.lines[line]}
        </q>
      ))}
    </blockquote>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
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
          <Button kind="quiet" icon="file" href="/proof">
            {t("button.try_sample")}
          </Button>
        </div>

        <div ref={path} className={s.path}>
          <ol>
            <li className={s.stop} data-stop data-reached={reached >= 1}>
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
            <li className={s.stop} data-stop data-reached={reached >= 2}>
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
            <li className={s.stop} data-stop data-reached={reached >= 3}>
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
          <div className={`${s.stop} ${s.end}`} data-stop data-reached={reached >= 4}>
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

/** A made-up notice. The lines that an answer comes from are marked as the path reaches that answer. */
function Notice({ notice, reached }: { notice: SampleNotice; reached: number }) {
  const { t } = useWords();
  const { lines } = notice;
  return (
    <figure className={s.notice}>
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
        <p>
          <mark data-on={reached >= 2}>{lines.paper}</mark>
        </p>
        <p>
          <mark data-on={reached >= 1}>{lines.college}</mark>
        </p>
        <p>
          <mark data-on={reached >= 1}>{lines.last}</mark>
        </p>
        <p>{lines.fee}</p>
      </div>
    </figure>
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

/** The stones that count the distance along an Indian road. */
function Milestone({ number }: { number: number }) {
  return (
    <svg className={s.stone} viewBox="0 0 64 82" aria-hidden="true" focusable="false">
      <ellipse className={s.ground} cx="32" cy="77" rx="31" ry="4.5" />
      <g className={s.slab}>
        <path className={s.face} d="M7 77V32a25 25 0 0 1 50 0v45z" />
        <path className={s.cap} d="M7 38v-6a25 25 0 0 1 50 0v6z" />
        <path className={s.rim} d="M7 77V32a25 25 0 0 1 50 0v45z" />
        <text x="32" y="67" textAnchor="middle">
          {number}
        </text>
      </g>
    </svg>
  );
}

const bends = {
  right: "M32 0C32 48 68 52 68 100",
  left: "M68 0C68 48 32 52 32 100",
  sun: "M32 0C32 48 50 52 50 100", // the last stretch runs into the middle ray of the sunrise
};

/** One stretch of the path, from this stop to the next. The orange line is uncovered when the stop is reached. */
function Road({ to }: { to: keyof typeof bends }) {
  return (
    <span className={s.road} data-to={to} aria-hidden="true">
      {[s.bed, s.walked].map((part) => (
        <svg key={part} className={part} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          <path d={bends[to]} />
        </svg>
      ))}
    </span>
  );
}

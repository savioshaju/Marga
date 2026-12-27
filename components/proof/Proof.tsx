"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { SampleTile } from "@/components/samples/SampleTile";
import tiles from "@/components/samples/Samples.module.css";
import { languages, type Lang } from "@/components/words/languages";
import { useDay } from "@/components/words/useDay";
import { useWords } from "@/components/words/WordsProvider";
import { VillageGround } from "@/components/VillageGround";
import { samples } from "@/lib/agent/parts";
import { testResults, trialResults } from "@/lib/agent/results";
import { setStart } from "@/lib/agent/start";
import type { TestResult, TrialResult } from "@/lib/agent/types";
import s from "./Proof.module.css";

/** Everything a visitor can check without trusting us: the samples, the tests and the timed trial. */
export function Proof() {
  const { t } = useWords();
  const router = useRouter();
  const warmed = useRef(false);
  function prepareAsk() {
    if (warmed.current) return;
    warmed.current = true;
    router.prefetch("/ask");
  }
  return (
    <PageFrame title={t("page.proof_title")} wide>
      <div className={s.intro}>
        <p data-read>{t("page.proof_text")}</p>
        <a className="btn outline" href="#tests-title">
          {t("page.proof_tests")}
          <Icon name="down" />
        </a>
      </div>

      <section className={s.part} aria-labelledby="samples-title">
        <h2 id="samples-title" data-read>
          {t("page.proof_samples")}
        </h2>
        <p data-read>{t("label.samples_invented")}</p>
        <ul className={tiles.list} onPointerEnter={prepareAsk} onFocus={prepareAsk}>
          {samples.map(({ id, docLang }) => (
            <li key={id}>
              <SampleTile
                id={id}
                onOpen={() => {
                  setStart({ sample: id });
                  router.push("/ask");
                }}
              >
                <small lang={docLang}>{languages.find(({ code }) => code === docLang)?.ownName}</small>
              </SampleTile>
            </li>
          ))}
        </ul>
      </section>

      <LiveTests />
      {testResults.length > 0 && <HandTests results={testResults} />}
      {trialResults.length > 0 && <Trial results={trialResults} />}
      <VillageGround />
    </PageFrame>
  );
}

type Row = { test: TestResult["test"]; results: { lang: Lang; passed: boolean }[] };

/** The same tests that we run before every release, on the visitor's own device and in all ten languages. */
function LiveTests() {
  const { t } = useWords();
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [total, setTotal] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const all = rows.flatMap((row) => row.results);
  const passed = all.filter((result) => result.passed).length;

  async function run() {
    if (active.current) return;
    const task = new AbortController();
    active.current = task;
    setRunning(true);
    setFailed(false);
    setRows([]);
    try {
      const { liveTests } = await import("@/lib/agent/tests");
      if (task.signal.aborted) return;
      setTotal(liveTests.length);
      for (const { test, run } of liveTests) {
        const results: Row["results"] = [];
        for (const { code } of languages) {
          if (task.signal.aborted) return;
          const checks = await run(code).catch(() => []);
          results.push({ lang: code, passed: checks.length > 0 && checks.every((check) => check.passed) });
        }
        if (task.signal.aborted) return;
        setRows((before) => [...before, { test, results }]);
        // Let the browser paint the row and handle Cancel between batches of checks.
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    } catch {
      if (!task.signal.aborted) setFailed(true);
    } finally {
      if (active.current === task) {
        active.current = null;
        setRunning(false);
      }
    }
  }

  function cancel() {
    active.current?.abort();
    active.current = null;
    setRows([]);
    setRunning(false);
  }

  return (
    <section className={s.part} aria-labelledby="tests-title">
      <h2 id="tests-title" tabIndex={-1} data-read>
        {t("page.proof_tests")}
      </h2>
      <p data-read>{t("page.proof_tests_text")}</p>
      <div className={`row actions ${s.run}`}>
        <Button kind="primary" icon={running ? "clock" : "play"} onClick={run} disabled={running} data-read>
          {t(running ? "page.proof_running" : "page.proof_run")}
        </Button>
        {running && <Button kind="quiet" onClick={cancel}>{t("button.cancel")}</Button>}
      </div>
      {running && <progress value={total ? rows.length : undefined} max={total || 1} aria-labelledby="tests-title" />}
      {failed && <p className="field-error" role="alert">{t("error.went_wrong")}</p>}
      <p className={s.sum} role="status">
        {running && t("page.proof_running")}
        {!running && !failed && all.length > 0 && t("page.proof_all_passed", { done: String(passed), all: String(all.length) })}
      </p>
      {rows.length > 0 && <Results rows={rows} />}
    </section>
  );
}

function Results({ rows }: { rows: Row[] }) {
  const { t } = useWords();
  return (
    <ul className={s.results}>
      {rows.map(({ test, results }) => (
        <li key={test}>
          <h3>{t(`test.${test}`)}</h3>
          <ul>
            {results.map(({ lang, passed }) => {
              const name = languages.find(({ code }) => code === lang)!.ownName;
              return (
                <li key={lang} data-passed={passed}>
                  <Icon name={passed ? "check" : "cross"} />
                  <span className="scripts" lang={lang}>
                    {name}
                  </span>
                  <span className="hidden-text">: {passed ? t("label.passed") : t("label.failed")}</span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function HandTests({ results }: { results: TestResult[] }) {
  const { t } = useWords();
  const day = useDay();
  const tests = [...new Set(results.map(({ test }) => test))];
  const last = results.map(({ ranOn }) => ranOn).sort().at(-1)!;
  return (
    <section className={s.part} aria-labelledby="hand-title">
      <h2 id="hand-title">{t("page.proof_by_hand")}</h2>
      <p>{day(last)}</p>
      <Results rows={tests.map((test) => ({ test, results: results.filter((result) => result.test === test) }))} />
    </section>
  );
}

export function Trial({ results }: { results: TrialResult[] }) {
  const { t } = useWords();
  const longest = Math.max(...results.flatMap(({ searchSeconds, appSeconds }) => [searchSeconds, appSeconds]));
  const middle = (seconds: number[]) => [...seconds].sort((a, b) => a - b)[Math.floor(seconds.length / 2)];
  const minutes = (seconds: number) => t("page.proof_minutes", { minutes: (seconds / 60).toFixed(1) });
  const bars = [
    { name: t("page.proof_search"), seconds: middle(results.map(({ searchSeconds }) => searchSeconds)) },
    { name: "Marga", seconds: middle(results.map(({ appSeconds }) => appSeconds)) },
  ];
  return (
    <section className={s.part} aria-labelledby="trial-title">
      <h2 id="trial-title">{t("page.proof_trial")}</h2>
      <p>{t("page.proof_trial_text")}</p>
      <dl className={s.trial}>
        {bars.map(({ name, seconds }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <i style={{ width: `${(seconds / longest) * 100}%` }} />
              <b>{minutes(seconds)}</b>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

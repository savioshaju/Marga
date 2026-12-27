"use client";

import { useEffect, useState } from "react";
import { DateForm } from "@/components/ask/DateForm";
import { Topics } from "@/components/ask/Topics";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { DayStrip } from "@/components/plan/DayStrip";
import { PlanPath } from "@/components/plan/PlanPath";
import { StateMark } from "@/components/plan/StateMark";
import { PageFrame } from "@/components/PageFrame";
import { HandTests, Trial } from "@/components/proof/Proof";
import { useDay } from "@/components/words/useDay";
import journeyExample from "@/lib/agent/examples/journey.json";
import type { Office } from "@/lib/agent/parts";
import { agentTests } from "@/lib/agent/tests";
import type { Journey, TestResult, TrialResult } from "@/lib/agent/types";
import { isDay } from "@/lib/planner/dates";
import planExample from "@/lib/planner/examples/plan.json";
import { countBack, lastSafeDay } from "@/lib/planner/lastSafeDay";
import { counts, planTests, type Check } from "@/lib/planner/tests";
import type { Plan, PlanItem } from "@/lib/planner/types";
import s from "./TestPlan.module.css";

const weekdays: Office["days"] = ["mon", "tue", "wed", "thu", "fri", "sat"];
const states: PlanItem["state"][] = ["ready", "fix", "missing", "not_checked", "not_asked"];

/** Invented, only to see how the proof page draws results. The real ones live in lib/agent/results.ts. */
const sampleResults: TestResult[] = [
  { test: "test_4", lang: "hi", passed: true, ranOn: "2027-02-01" },
  { test: "test_4", lang: "ml", passed: false, ranOn: "2027-02-01" },
  { test: "test_5", lang: "en", passed: true, ranOn: "2027-02-01" },
];
const sampleTrial: TrialResult[] = [
  { person: 1, searchSeconds: 900, appSeconds: 210 },
  { person: 2, searchSeconds: 1200, appSeconds: 240 },
  { person: 3, searchSeconds: 780, appSeconds: 180 },
];

/** For the team only, so it stays in English: every shared part of the screens, and the date counts with their right answers. */
export function TestPlan() {
  return (
    <PageFrame title="Test page: plan">
      <p>For the team. Everything on this page is SAMPLE data.</p>
      <Calculator />
      <Tests title="Planner" load={planTests} />
      <Tests title="What Marga does on each message" load={agentTests} />
      <Example />
      <p className={s.stamp}>SAMPLE results, not real ones</p>
      <HandTests results={sampleResults} />
      <Trial results={sampleTrial} />
      <Parts />
    </PageFrame>
  );
}

function Calculator() {
  const day = useDay();
  const [neededBy, setNeededBy] = useState(counts[0].neededBy);
  const [workingDays, setWorkingDays] = useState("6");
  const [closed, setClosed] = useState("");
  const closedDates = closed.split(/[\s,]+/).filter(isDay);
  const office: Office = { name: "SAMPLE office", days: weekdays, closedDates };
  const days = Math.min(60, Math.max(0, Number(workingDays) || 0));
  const works = isDay(neededBy);

  return (
    <section className={s.part} aria-labelledby="count">
      <h2 id="count">Last safe day</h2>
      <p>Office open Monday to Saturday. Two spare days are always kept.</p>
      <div className={s.fields}>
        <label>
          Needed by
          <input type="date" value={neededBy} onChange={(event) => setNeededBy(event.target.value)} />
        </label>
        <label>
          Working days
          <input type="number" min={0} max={60} value={workingDays} onChange={(event) => setWorkingDays(event.target.value)} />
        </label>
        <label>
          Closed dates
          <input placeholder="2027-02-13, 2027-02-15" value={closed} onChange={(event) => setClosed(event.target.value)} />
        </label>
      </div>
      <p className={s.answer} role="status">
        {works ? day(lastSafeDay(neededBy, days, office)) : "Choose a date first."}
      </p>
      {works && <DayStrip days={countBack(neededBy, days, office)} />}
      <table>
        <thead>
          <tr>
            <th scope="col">Office</th>
            <th scope="col">Right answer</th>
            <th scope="col">Our answer</th>
          </tr>
        </thead>
        <tbody>
          {counts.map((one) => (
            <tr key={one.office}>
              <th scope="row">
                {one.office}
                <small>Needed by {one.neededBy}</small>
              </th>
              <td data-label="Right answer">{one.answer}</td>
              <td data-label="Our answer">{lastSafeDay(one.neededBy, 6, { ...office, closedDates: one.closed })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Tests({ title, load }: { title: string; load: () => Check[] | Promise<Check[]> }) {
  const [checks, setChecks] = useState<Check[] | null>(null);
  useEffect(() => {
    void Promise.resolve(load()).then(setChecks);
  }, [load]);
  const failed = checks?.filter(({ passed }) => !passed) ?? [];
  return (
    <section className={s.part}>
      <h2>{title}</h2>
      <p className={s.answer} role="status">
        {checks ? `${checks.length - failed.length} of ${checks.length} checks passed` : "Checking…"}
      </p>
      {failed.map(({ name, wanted, got }, i) => (
        <p key={i} className={s.failed}>
          <Icon name="cross" /> {name}. Wanted {wanted}, got {got}.
        </p>
      ))}
      {checks && (
        <details>
          <summary className="btn quiet">Show all checks</summary>
          <ul>
            {checks.map(({ name, wanted, passed }, i) => (
              <li key={i}>
                <Icon name={passed ? "check" : "cross"} />
                <span>
                  {name}
                  {wanted.length < 40 && <small>{wanted}</small>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Example() {
  const nothing = () => {};
  return (
    <section className={s.part} aria-label="The plan of our shared schema">
      <PlanPath
        journey={{ ...(journeyExample as Journey), plan: planExample as Plan }}
        onHave={nothing}
        onChange={nothing}
        onChangeDay={nothing}
      />
    </section>
  );
}

function Parts() {
  const [picked, setPicked] = useState("Nothing yet");
  return (
    <section className={s.part} aria-labelledby="parts">
      <h2 id="parts">Shared parts</h2>
      <p role="status">Last tap: {picked}</p>
      <div className="row actions">
        <Button kind="primary" icon="check" onClick={() => setPicked("Primary")}>
          Primary
        </Button>
        <Button kind="secondary" icon="file" onClick={() => setPicked("Secondary")}>
          Secondary
        </Button>
      </div>
      <div className="row">
        <Button kind="outline" onClick={() => setPicked("Outline")}>
          Outline
        </Button>
        <Button onClick={() => setPicked("Plain")}>Plain</Button>
        <Button kind="quiet" icon="undo" onClick={() => setPicked("Quiet")}>
          Quiet
        </Button>
      </div>
      <div className="row">
        {states.map((state) => (
          <StateMark key={state} state={state} />
        ))}
      </div>
      <Card>A card, for words that belong together.</Card>
      <DateForm onDay={setPicked} />
      <Topics />
    </section>
  );
}

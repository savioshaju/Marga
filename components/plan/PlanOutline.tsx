"use client";

import type { CSSProperties } from "react";
import { Logo } from "@/components/Logo";
import { Milestone, Road } from "@/components/path/Path";
import p from "@/components/path/Path.module.css";
import { useWords } from "@/components/words/WordsProvider";
import type { Journey, Paper } from "@/lib/agent/types";
import { stateOf } from "@/lib/planner/makePlan";
import { PlanHeading } from "./PlanHeading";
import { roadFrom } from "./roadFrom";
import { StateMark } from "./StateMark";
import s from "./Plan.module.css";

/** The road ahead: which papers this service needs. It is there from the first answer, before any date is known. */
export function PlanOutline({ papers, journey, asking }: { papers: Paper[]; journey: Journey; asking: Paper | null }) {
  const { t } = useWords();
  const items = papers.map((paper) => ({ paper, state: stateOf(journey.papers.find((answer) => answer.paper === paper)) }));
  const done = items.filter(({ state }) => state === "ready").length;
  return (
    <section className={`${s.plan} ${s.outline}`} aria-labelledby="plan-title">
      <PlanHeading done={done} total={papers.length} />
      <div className={p.path} data-narrow="true">
        <ol>
          {items.map(({ paper, state }, i) => (
            <li
              key={paper}
              className={p.stop}
              data-ahead="true"
              aria-current={paper === asking ? "step" : undefined}
              style={{ viewTransitionName: `paper-${paper}`, "--i": i } as CSSProperties}
            >
              <Milestone number={i + 1} done={state === "ready"} />
              <Road to={roadFrom(i, papers.length)} />
              <div className={s.step} data-asked={paper === asking}>
                <div className={s.name}>
                  <h3 data-read>{t(`paper.${paper}`)}</h3>
                  <StateMark state={state} />
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className={p.stop} style={{ viewTransitionName: "plan-goal" } as CSSProperties}>
          <Logo className={s.sunrise} />
        </div>
      </div>
    </section>
  );
}

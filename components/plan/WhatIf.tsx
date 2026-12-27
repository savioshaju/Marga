"use client";

import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { useWords } from "@/components/words/WordsProvider";
import { getText, proposedRules, type RuleRecord } from "@/lib/agent/parts";
import { ruleInWords } from "@/lib/agent/ruleInWords";
import { collectRules } from "@/lib/agent/turn";
import type { Journey } from "@/lib/agent/types";
import { write } from "@/lib/agent/write";
import { comparePlans, type PlanChange } from "@/lib/planner/compare";
import { makePlan, refOf } from "@/lib/planner/makePlan";
import type { Plan } from "@/lib/planner/types";
import { SourceCards } from "./SourceCards";
import s from "./Plan.module.css";

type Props = { journey: Journey & { plan: Plan }; onSwitch: (whatIf: string[]) => void };

/** A picture of what a rule is about, so the three can be told apart before reading them. */
function pictureOfRule({ kind, when }: RuleRecord): IconName {
  if (kind !== "test_needed") return "file";
  return when[0]?.fact === "challan_history" ? "rupee" : "wheel"; // a challan is a fine
}

/** Rules that are only proposed. Switching one on changes the plan on the screen, never the law. */
export function WhatIf({ journey, onSwitch }: Props) {
  const { t, lang } = useWords();
  const { plan, whatIf, place } = journey;
  const [rules, setRules] = useState<{ rule: RuleRecord; words: string }[]>([]);
  const [change, setChange] = useState<PlanChange | null>(null);

  useEffect(() => {
    let wanted = true;
    void (async () => {
      const found = await proposedRules(plan.service, place);
      const inWords = await Promise.all(
        found.map(async (rule) => ({ rule, words: await write(ruleInWords(rule), lang, getText) })),
      );
      if (wanted) setRules(inWords);
    })();
    return () => {
      wanted = false;
    };
  }, [plan.service, place, lang]);

  // The same journey under today's law, to say what the switch changed.
  useEffect(() => {
    let wanted = true;
    void (async () => {
      const today = { ...journey, whatIf: [] };
      const before = whatIf.length > 0 ? makePlan(today, await collectRules(today, plan.madeOn), plan.madeOn) : null;
      if (wanted) setChange(before && comparePlans(before, plan));
    })();
    return () => {
      wanted = false;
    };
  }, [journey, plan, whatIf]);

  if (rules.length === 0) return null;
  const isSame = change && change.gone.length + change.added.length === 0 && !change.test;

  return (
    <section className={s.whatIf} aria-labelledby="what-if-title">
      <h2 id="what-if-title" data-read>
        {t("label.what_if")}
      </h2>
      <p data-read>{t("label.what_if_text")}</p>
      <ul>
        {rules.map(({ rule, words }) => {
          const ref = refOf(rule);
          const isOn = whatIf.includes(ref);
          return (
            <li key={ref} data-on={isOn}>
              <label className={s.switch}>
                <span className={s.picture}>
                  <Icon name={pictureOfRule(rule)} />
                </span>
                <span>{words}</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={isOn}
                  onChange={() => onSwitch(isOn ? whatIf.filter((one) => one !== ref) : [...whatIf, ref])}
                />
              </label>
              <SourceCards sources={[ref]} journey={journey} />
            </li>
          );
        })}
      </ul>
      <div role="status">
        {change && (
          <div className={s.change}>
            {change.gone.map((paper) => (
              <p key={paper}>
                <Icon name="cross" />
                {t("label.what_if_gone", { paper: t(`paper.${paper}`) })}
              </p>
            ))}
            {change.added.map((paper) => (
              <p key={paper}>
                <Icon name="plus" />
                {t("label.what_if_added", { paper: t(`paper.${paper}`) })}
              </p>
            ))}
            {change.test && (
              <p>
                <Icon name={change.test === "needed" ? "alert" : "check"} />
                {t("label.driving_test")}: {t(change.test === "needed" ? "label.test_needed" : "label.test_not_needed")}
              </p>
            )}
            {isSame && (
              <p>
                <Icon name="check" />
                {t("label.what_if_same")}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

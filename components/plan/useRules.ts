"use client";

import { useEffect, useState } from "react";
import type { RuleRecord } from "@/lib/agent/parts";
import { collectRules } from "@/lib/agent/turn";
import type { Journey } from "@/lib/agent/types";
import { todayInIndia } from "@/lib/planner/dates";

/** The rules behind a plan. Empty until they are loaded, and while there is no journey. */
export function useRules(journey: Journey | null): RuleRecord[] {
  const [rules, setRules] = useState<RuleRecord[]>([]);
  useEffect(() => {
    if (!journey) return;
    let wanted = true;
    collectRules(journey, journey.plan?.madeOn ?? todayInIndia()).then((found) => wanted && setRules(found));
    return () => {
      wanted = false;
    };
  }, [journey]);
  return rules;
}

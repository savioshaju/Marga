import { NextResponse } from "next/server";
import { todayInIndia } from "@/lib/planner/dates";
import { getRuleChecks } from "@/lib/db";
import { SAMPLE_RULES } from "@/lib/rules/sample-rules";
import {
  computeRuleState,
  getWatcherMode,
  type RuleCheckRow,
} from "@/lib/rules/watcher";

export async function GET() {
  const today = todayInIndia();
  const mode = getWatcherMode();

  let checks: RuleCheckRow[] = [];
  try {
    checks = await getRuleChecks();
  } catch {
    checks = [];
  }

  const states = SAMPLE_RULES.filter((r) => r.status !== "proposed").map((r) =>
    computeRuleState(r, checks, today, mode)
  );

  return NextResponse.json(states);
}

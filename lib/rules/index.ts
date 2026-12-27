import { SAMPLE_RULES } from "./sample-rules";
import type {
  ChangeNote,
  PaperCode,
  PlaceCode,
  RuleRecord,
  RuleRef,
  RuleState,
  RuleWhen,
  SampleChange,
  ServiceCode,
} from "./types";

export const SAMPLE_CHANGES_STORAGE_KEY = "marga.sampleChanges";

export interface JourneyLikeForChanges {
  service: ServiceCode | null;
  place: PlaceCode;
  facts: {
    birthDate: string | null;
    licenceExpiry: string | null;
    challanHistory: boolean | null;
    collegeDate: string | null;
    lastDate: string | null;
    submitOn: string | null;
  };
  plan: {
    submitOn: string;
    neededBy: string;
    items: Array<{
      paper: PaperCode;
      lastSafeDay: string | null;
    }>;
    rulesUsed: RuleRef[];
  } | null;
  whatIf: RuleRef[];
}

export function ruleRef(rule: Pick<RuleRecord, "id" | "version">): RuleRef {
  return `${rule.id}@${rule.version}` as RuleRef;
}

export function parseRuleRef(ref: RuleRef): { id: string; version: number } | null {
  const idx = ref.lastIndexOf("@");
  if (idx <= 0) return null;
  const id = ref.slice(0, idx);
  const version = Number(ref.slice(idx + 1));
  if (!Number.isInteger(version) || version < 1) return null;
  return { id, version };
}

export function loadSampleChanges(): SampleChange[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAMPLE_CHANGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SampleChange[]) : [];
  } catch {
    return [];
  }
}

function applyApprovedSampleChanges(
  baseRules: RuleRecord[],
  sampleChanges: SampleChange[]
): RuleRecord[] {
  const approved = sampleChanges.filter((c) => c.approvedOn !== null);
  if (approved.length === 0) return baseRules;

  const result = baseRules.map((r) => ({ ...r }));

  for (const change of approved) {
    const oldParsed = parseRuleRef(change.oldRule);
    const newParsed = parseRuleRef(change.newRule);
    if (!oldParsed || !newParsed || !change.approvedOn) continue;

    const oldRule = result.find(
      (r) => r.id === oldParsed.id && r.version === oldParsed.version
    );
    if (!oldRule) continue;

    // Close old version the day before approval
    oldRule.endsOn = shiftDate(change.approvedOn, -1);

    // Avoid adding duplicate version if already present
    const exists = result.some(
      (r) => r.id === newParsed.id && r.version === newParsed.version
    );
    if (exists) continue;

    const newValue =
      oldRule.kind === "last_date" && "date" in oldRule.value
        ? { ...oldRule.value, date: change.newDate }
        : oldRule.value;

    result.push({
      ...oldRule,
      version: newParsed.version,
      value: newValue,
      plainRule: change.newLine.replace(/^SAMPLE LINE:\s*/i, ""),
      officialLine: change.newLine,
      status: "in_force",
      startsOn: change.approvedOn,
      endsOn: null,
      lastChecked: change.approvedOn,
      isSample: true,
    });
  }

  return result;
}

function shiftDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function isRuleActiveOnDate(rule: RuleRecord, onDate: string): boolean {
  if (rule.status === "proposed") return false;
  if (rule.startsOn === null) return false;
  if (rule.startsOn > onDate) return false;
  if (rule.endsOn !== null && rule.endsOn < onDate) return false;
  return true;
}

/**
 * Returns the active rules for `service` in `place` (plus national `IN` rules) on `onDate`.
 * Proposed rules listed in `whatIf` override the in-force rule with the same id.
 * Approved `sampleChanges` replace the old rule version with the approved version.
 */
export function getRules(
  service: ServiceCode,
  place: PlaceCode,
  onDate: string,
  whatIf: RuleRef[] = [],
  options?: {
    allRules?: RuleRecord[];
    sampleChanges?: SampleChange[];
  }
): RuleRecord[] {
  const sourceRules = options?.allRules ?? SAMPLE_RULES;
  const changes = options?.sampleChanges ?? loadSampleChanges();
  const effectiveRules = applyApprovedSampleChanges(sourceRules, changes);

  const matching = effectiveRules.filter(
    (r) => r.service === service && (r.place === place || r.place === "IN")
  );

  const byId = new Map<string, RuleRecord>();

  // 1. Pick in-force (or sources_differ) rule active on `onDate`
  for (const rule of matching) {
    if (!isRuleActiveOnDate(rule, onDate)) continue;
    const prev = byId.get(rule.id);
    if (!prev || rule.version > prev.version) {
      byId.set(rule.id, rule);
    }
  }

  // 2. Apply any proposed rule explicitly enabled in `whatIf`
  const whatIfSet = new Set(whatIf);
  for (const rule of matching) {
    if (rule.status !== "proposed") continue;
    if (!whatIfSet.has(ruleRef(rule))) continue;
    byId.set(rule.id, rule);
  }

  return Array.from(byId.values());
}

/**
 * Fetches rule watcher states from `/api/rule-states`.
 * Per HLT-AG-27_schema.md section 5: if the database/API does not answer,
 * fall back to `RuleRecord.lastChecked` with `beingChecked: false` and `confirmWithOffice: false`.
 */
export async function getRuleStates(
  fallbackRules: RuleRecord[] = SAMPLE_RULES
): Promise<RuleState[]> {
  try {
    const res = await fetch("/api/rule-states");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data as RuleState[];
    }
  } catch {
    // Fall back to static RuleRecord metadata
  }

  return fallbackRules
    .filter((r) => r.status !== "proposed")
    .map((r) => ({
      rule: ruleRef(r),
      lastChecked: r.lastChecked,
      beingChecked: false,
      confirmWithOffice: false,
    }));
}

function fullYearsOn(birthDate: string, onDate: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [oy, om, od] = onDate.split("-").map(Number);
  let years = oy - by;
  if (om < bm || (om === bm && od < bd)) {
    years -= 1;
  }
  return years;
}

function isRuleConditionMet(
  when: RuleWhen[],
  facts: JourneyLikeForChanges["facts"],
  onDate: string
): boolean {
  for (const cond of when) {
    if (cond.fact === "age") {
      if (!facts.birthDate || typeof cond.value !== "number") return false;
      const age = fullYearsOn(facts.birthDate, onDate);
      if (cond.is === "over" && !(age > cond.value)) return false;
      if (cond.is === "at_least" && !(age >= cond.value)) return false;
      if (cond.is === "equal_to" && age !== cond.value) return false;
    } else if (cond.fact === "challan_history") {
      if (facts.challanHistory === null) return false;
      if (cond.is === "equal_to" && facts.challanHistory !== cond.value) {
        return false;
      }
    } else if (cond.fact === "months_after_expiry") {
      if (!facts.licenceExpiry || typeof cond.value !== "number") return false;
      const [ey, em, ed] = facts.licenceExpiry.split("-").map(Number);
      const limit = new Date(Date.UTC(ey, em - 1 + cond.value, ed));
      const [oy, om, od] = onDate.split("-").map(Number);
      const sub = new Date(Date.UTC(oy, om - 1, od));
      if (cond.is === "over" && !(sub > limit)) return false;
      if (cond.is === "at_least" && !(sub >= limit)) return false;
    }
  }
  return true;
}

/**
 * Compares the rule versions used when `journey.plan` was built against the
 * current rules in force on `today` (including approved sample changes).
 */
export function findChanges(
  journey: JourneyLikeForChanges,
  today: string,
  options?: {
    allRules?: RuleRecord[];
    sampleChanges?: SampleChange[];
  }
): ChangeNote[] {
  if (!journey.plan || !journey.service) return [];

  const sourceRules = options?.allRules ?? SAMPLE_RULES;
  const changes = options?.sampleChanges ?? loadSampleChanges();
  const effectiveRules = applyApprovedSampleChanges(sourceRules, changes);

  const byRef = new Map<RuleRef, RuleRecord>();
  for (const r of effectiveRules) {
    byRef.set(ruleRef(r), r);
  }

  const usedById = new Map<string, RuleRecord>();
  for (const ref of journey.plan.rulesUsed) {
    const rec = byRef.get(ref);
    if (rec) usedById.set(rec.id, rec);
  }

  const currentOnDate = journey.plan.submitOn || today;
  const servicesToCheck = new Set<ServiceCode>([journey.service]);
  for (const rec of usedById.values()) {
    servicesToCheck.add(rec.service);
  }

  const currentRules: RuleRecord[] = [];
  for (const svc of servicesToCheck) {
    currentRules.push(
      ...getRules(svc, journey.place, currentOnDate, journey.whatIf, {
        allRules: sourceRules,
        sampleChanges: changes,
      })
    );
  }

  const notes: ChangeNote[] = [];

  for (const current of currentRules) {
    const old = usedById.get(current.id) ?? null;
    if (old && old.version === current.version) continue;

    if (
      current.kind === "paper_needed" &&
      "paper" in current.value
    ) {
      const oldApplies = old
        ? isRuleConditionMet(old.when, journey.facts, currentOnDate)
        : false;
      const newApplies = isRuleConditionMet(
        current.when,
        journey.facts,
        currentOnDate
      );

      if (oldApplies && !newApplies) {
        notes.push({
          effect: "paper_removed",
          paper: current.value.paper,
          oldRule: old ? ruleRef(old) : null,
          newRule: ruleRef(current),
          before: null,
          after: null,
        });
      } else if (!oldApplies && newApplies) {
        notes.push({
          effect: "paper_added",
          paper: current.value.paper,
          oldRule: old ? ruleRef(old) : null,
          newRule: ruleRef(current),
          before: null,
          after: null,
        });
      }
    } else if (current.kind === "test_needed") {
      const oldApplies = old
        ? isRuleConditionMet(old.when, journey.facts, currentOnDate)
        : false;
      const newApplies = isRuleConditionMet(
        current.when,
        journey.facts,
        currentOnDate
      );

      if (oldApplies && !newApplies) {
        notes.push({
          effect: "test_removed",
          paper: null,
          oldRule: old ? ruleRef(old) : null,
          newRule: ruleRef(current),
          before: null,
          after: null,
        });
      } else if (!oldApplies && newApplies) {
        notes.push({
          effect: "test_added",
          paper: null,
          oldRule: old ? ruleRef(old) : null,
          newRule: ruleRef(current),
          before: null,
          after: null,
        });
      }
    } else if (
      current.kind === "fee" &&
      old &&
      old.kind === "fee" &&
      "rupees" in old.value &&
      "rupees" in current.value &&
      old.value.rupees !== current.value.rupees
    ) {
      notes.push({
        effect: "fee_changed",
        paper: null,
        oldRule: ruleRef(old),
        newRule: ruleRef(current),
        before: old.value.rupees,
        after: current.value.rupees,
      });
    } else if (
      current.kind === "last_date" &&
      old &&
      old.kind === "last_date" &&
      "date" in old.value &&
      "date" in current.value &&
      old.value.date !== current.value.date
    ) {
      const oldNeededBy = journey.plan.neededBy;
      const newNeededBy =
        current.value.date < oldNeededBy ? current.value.date : oldNeededBy;
      const dayDelta =
        (Date.parse(`${newNeededBy}T00:00:00Z`) -
          Date.parse(`${oldNeededBy}T00:00:00Z`)) /
        86_400_000;

      const firstItem = journey.plan.items.find((i) => i.lastSafeDay !== null);
      if (firstItem && firstItem.lastSafeDay) {
        notes.push({
          effect: "day_moved",
          paper: firstItem.paper,
          oldRule: ruleRef(old),
          newRule: ruleRef(current),
          before: firstItem.lastSafeDay,
          after: shiftDate(firstItem.lastSafeDay, Math.round(dayDelta)),
        });
      } else {
        notes.push({
          effect: "day_moved",
          paper: null,
          oldRule: ruleRef(old),
          newRule: ruleRef(current),
          before: old.value.date,
          after: current.value.date,
        });
      }
    }
  }

  return notes;
}

export * from "./types";
export { SAMPLE_RULES } from "./sample-rules";

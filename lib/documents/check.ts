import type { Reading } from "@/lib/reading/types";
import type { DocumentCheck, FixReason, NameMatch, Paper } from "./types";

/** Stand-in for Vishakh's Journey schema (section 7). */
export interface JourneyFacts {
  holderName?: string | null;
  submitOn?: string | null;
  collegeDate?: string | null;
  lastDate?: string | null;
  certificateFrom?: string | null;
}

export interface Journey {
  facts: JourneyFacts;
}

export type ValidityMonthsResolver = (
  paper: Paper,
  checkedFor: string
) => number | null;

export interface CheckDocumentOptions {
  /** Submission date (YYYY-MM-DD) to test validity against, not today. */
  checkedFor: string;
  /** Optional name match result from Kishan's K2 helper. */
  nameMatch?: NameMatch | null;
  /** Official validity in months when expiry_date is not printed (default 12). */
  validityMonths?: number;
  /** Optional callback to resolve validity months dynamically (e.g., from rules). */
  getValidityMonths?: ValidityMonthsResolver;
  /** Official validity in days (legacy fallback). */
  validityDays?: number;
  /** Optional oldest accepted issue date (YYYY-MM-DD) from a notice's certificate_from rule. */
  certificateFrom?: string | null;
  /** When true, only reads details with confirmed === true. */
  requireConfirmed?: boolean;
}

/** Stand-in for Kishan's matchNames(first, second) until K2 is integrated. */
export function matchNamesStandIn(first: string, second: string): NameMatch {
  const f = first.trim().toLowerCase();
  const s = second.trim().toLowerCase();
  if (f === s) {
    return { first, second, result: "same", personSaid: null };
  }
  // Known sample cross-script pair: Anil Kumar <-> അനിൽ കുമാർ
  if (
    (f === "anil kumar" && second.trim() === "അനിൽ കുമാർ") ||
    (s === "anil kumar" && first.trim() === "അനിൽ കുമാർ")
  ) {
    return { first, second, result: "same", personSaid: null };
  }
  return { first, second, result: "unsure", personSaid: null };
}

function addMonthsMinusOneDay(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getDetailString(
  reading: Reading,
  name: string,
  requireConfirmed: boolean
): string | null {
  const found = reading.details.find(
    (d) => d.name === name && (!requireConfirmed || d.confirmed)
  );
  return typeof found?.value === "string" ? found.value : null;
}

function pickSubmissionDate(facts: JourneyFacts): string {
  if (facts.submitOn) return facts.submitOn;
  const dates = [facts.collegeDate, facts.lastDate].filter(
    (d): d is string => Boolean(d)
  );
  if (dates.length > 0) {
    return dates.sort()[0];
  }
  return new Date().toISOString().slice(0, 10);
}

function isJourney(arg: Journey | CheckDocumentOptions): arg is Journey {
  return "facts" in arg;
}

/**
 * S5: Checks document type, readability, name match, and expiry against the submission day.
 * Plain code only, no AI.
 */
export function checkDocument(
  paper: Paper,
  reading: Reading,
  journeyOrOptions: Journey | CheckDocumentOptions,
  validityOrResolver: number | ValidityMonthsResolver = 12
): DocumentCheck {
  const reasons: FixReason[] = [];

  let checkedFor: string;
  let nameMatch: NameMatch | null = null;
  let certificateFrom: string | null = null;
  let requireConfirmed = false;
  let months: number | null =
    typeof validityOrResolver === "number" ? validityOrResolver : 12;
  let resolver: ValidityMonthsResolver | undefined =
    typeof validityOrResolver === "function" ? validityOrResolver : undefined;
  let legacyDays: number | undefined;

  if (isJourney(journeyOrOptions)) {
    const { facts } = journeyOrOptions;
    checkedFor = pickSubmissionDate(facts);
    certificateFrom = facts.certificateFrom ?? null;
    requireConfirmed = true;
    const docHolder = getDetailString(reading, "holder_name", requireConfirmed);
    if (facts.holderName && docHolder) {
      nameMatch = matchNamesStandIn(facts.holderName, docHolder);
    }
  } else {
    checkedFor = journeyOrOptions.checkedFor;
    nameMatch = journeyOrOptions.nameMatch ?? null;
    certificateFrom = journeyOrOptions.certificateFrom ?? null;
    requireConfirmed = journeyOrOptions.requireConfirmed ?? false;
    months = journeyOrOptions.validityMonths ?? months;
    resolver = journeyOrOptions.getValidityMonths ?? resolver;
    legacyDays = journeyOrOptions.validityDays;
  }

  if (resolver) {
    const resolved = resolver(paper, checkedFor);
    if (typeof resolved === "number") {
      months = resolved;
    }
  }

  if (!reading.readable) {
    reasons.push("not_readable");
  }

  if (reading.docType !== paper) {
    reasons.push("wrong_type");
  }

  if (nameMatch) {
    if (nameMatch.result === "different" || nameMatch.personSaid === false) {
      reasons.push("name_differs");
    }
  }

  const issueDate = getDetailString(reading, "issue_date", requireConfirmed);
  let expiresOn = getDetailString(reading, "expiry_date", requireConfirmed);
  if (!expiresOn && issueDate) {
    expiresOn =
      legacyDays !== undefined
        ? addDaysIso(issueDate, legacyDays - 1)
        : addMonthsMinusOneDay(issueDate, months ?? 12);
  }

  // An expired old_licence is never 'fix' for 'expired', because that is the paper being renewed.
  const pastExpiry = Boolean(expiresOn && expiresOn < checkedFor);
  const beforeCertificateFrom = Boolean(
    certificateFrom && issueDate && issueDate < certificateFrom
  );
  if (paper !== "old_licence" && (pastExpiry || beforeCertificateFrom)) {
    reasons.push("expired");
  }

  let result: DocumentCheck["result"] = "ready";
  if (reasons.length > 0) {
    result = "fix";
  } else if (nameMatch?.result === "unsure" && nameMatch.personSaid === null) {
    result = "ask_person";
  }

  return {
    paper,
    result,
    reasons,
    expiresOn,
    checkedFor,
    nameMatch,
  };
}

import type { DocType, Reading } from "@/lib/reading/types";
import type { DocumentCheck, FixReason, NameMatch } from "./types";

export interface CheckDocumentOptions {
  /** Submission date (YYYY-MM-DD) to test validity against, not today. */
  checkedFor: string;
  /** Optional name match result from Kishan's K2 helper. */
  nameMatch?: NameMatch | null;
  /** Official validity in days when expiry_date is not printed (e.g. 365 for Kerala income certificate). */
  validityDays?: number;
  /** Optional oldest accepted issue date (YYYY-MM-DD) from a notice's certificate_from rule. */
  certificateFrom?: string | null;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getDetailString(reading: Reading, name: string): string | null {
  const found = reading.details.find((d) => d.name === name);
  return typeof found?.value === "string" ? found.value : null;
}

/**
 * S5: Checks document type, readability, name match, and expiry against the submission day.
 */
export function checkDocument(
  paper: DocType,
  reading: Reading,
  options: CheckDocumentOptions
): DocumentCheck {
  const reasons: FixReason[] = [];
  const {
    checkedFor,
    nameMatch = null,
    validityDays = 365,
    certificateFrom = null,
  } = options;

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

  const issueDate = getDetailString(reading, "issue_date");
  let expiresOn = getDetailString(reading, "expiry_date");
  if (!expiresOn && issueDate) {
    // Official 1-year validity ends the day before the next year's issue date
    expiresOn = addDaysIso(issueDate, validityDays - 1);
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

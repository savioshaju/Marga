import { SAMPLE_RULES, ruleRef } from "../rules/index";
import type { RuleRecord, RuleRef } from "../rules/types";
import type {
  FormCheck,
  FormCheckResult,
  FormCheckSign,
  MessageCheck,
} from "./types";

/**
 * Structural input matching Savio's `MaskedText` (lib/privacy/types.ts).
 */
export interface MaskedTextInput {
  text: string;
  hidden: Array<"otp" | "aadhaar" | "password">;
}

/**
 * Structural input matching Savio's `Reading` (lib/reading/types.ts).
 */
export interface ReadingDetailInput {
  name: string;
  value: unknown;
  original: string | null;
  lang: string;
  sure: "high" | "low";
  confirmed: boolean;
}

export interface ReadingInput {
  docType: string;
  docLang: string;
  pages: number;
  readable: boolean;
  readBy: string;
  noticeId: string | null;
  details: ReadingDetailInput[];
  text: string;
  isSample: boolean;
}

function findRuleRef(
  rules: RuleRecord[],
  id: string,
  status?: RuleRecord["status"]
): RuleRef | null {
  const matches = rules
    .filter((r) => r.id === id && (!status || r.status === status))
    .sort((a, b) => b.version - a.version);
  return matches.length > 0 ? ruleRef(matches[0]) : null;
}

/**
 * P7 — Checks whether a forwarded message (already passed through `hidePrivate`)
 * matches an official rule, a proposed rule (not yet law), or nothing in our records.
 * Plain code only; never calls AI.
 */
export function checkMessage(
  masked: MaskedTextInput,
  rules: RuleRecord[] = SAMPLE_RULES
): MessageCheck {
  const text = masked.text.toLowerCase();

  const mentionsMedical =
    /medical|form\s*-?\s*1\s*a|fitness\s*certificate|डॉक्टर|चिकित्सा|मेडिकल|മെഡിക്കൽ/.test(
      text
    );
  const mentionsDrivingTest =
    /driving\s*test|retake\s*test|retest|skill\s*test|ड्राइविंग\s*टेस्ट|ഡ്രൈവിംഗ്\s*ടെസ്റ്റ്/.test(
      text
    );
  const mentionsLicence =
    /licence|license|\bdl\b|renewal|renew|लाइसेंस|ലൈസൻസ്/.test(text);
  const mentionsIncomeCert =
    /income\s*certificate|आय\s*प्रमाण|വരുമാന\s*സർട്ടിഫിക്കറ്റ്/.test(text);

  // 1. Proposed: medical certificate age raised to 60 (Test 5)
  if (mentionsMedical && /\b60\b/.test(text)) {
    return {
      result: "proposed",
      matchedRule: findRuleRef(rules, "licence-medical-age", "proposed"),
      ruleToday: findRuleRef(rules, "licence-medical-age", "in_force"),
    };
  }

  // 2. Official: medical certificate above age 40
  if (mentionsMedical && /\b40\b/.test(text)) {
    const today = findRuleRef(rules, "licence-medical-age", "in_force");
    return {
      result: today ? "official" : "not_found",
      matchedRule: today,
      ruleToday: today,
    };
  }

  // 3. Proposed: driving test at renewal from age 75
  if (mentionsDrivingTest && /\b75\b/.test(text)) {
    return {
      result: "proposed",
      matchedRule: findRuleRef(rules, "licence-test-age", "proposed"),
      ruleToday: null,
    };
  }

  // 4. Proposed: driving test for drivers with a challan history
  if (mentionsDrivingTest && /challan|offend|violation|चालान/.test(text)) {
    return {
      result: "proposed",
      matchedRule: findRuleRef(rules, "licence-test-challan", "proposed"),
      ruleToday: null,
    };
  }

  // 5. Official: driving test if more than 1 year / 12 months after expiry
  if (
    mentionsDrivingTest &&
    /\b(1\s*year|one\s*year|12\s*month|after\s*expiry)\b/.test(text)
  ) {
    const today = findRuleRef(rules, "licence-test-late", "in_force");
    return {
      result: today ? "official" : "not_found",
      matchedRule: today,
      ruleToday: today,
    };
  }

  // 6. Official: licence renewal window (1 year before to 1 year after)
  if (
    mentionsLicence &&
    /\b(1\s*year|one\s*year|12\s*month)\b/.test(text) &&
    /before|after|window/.test(text)
  ) {
    const today = findRuleRef(rules, "licence-window", "in_force");
    return {
      result: today ? "official" : "not_found",
      matchedRule: today,
      ruleToday: today,
    };
  }

  // 7. Official: licence renewal fee (Rs. 200)
  if (mentionsLicence && /\bfee|rupee|rs\.?|₹\b/.test(text) && /\b200\b/.test(text)) {
    const today = findRuleRef(rules, "licence-fee", "in_force");
    return {
      result: today ? "official" : "not_found",
      matchedRule: today,
      ruleToday: today,
    };
  }

  // 8. Official: income certificate working days (6 days)
  if (mentionsIncomeCert && /\b6\b/.test(text) && /day|working|दिन|ദിവസം/.test(text)) {
    const today = findRuleRef(rules, "income-days", "in_force");
    return {
      result: today ? "official" : "not_found",
      matchedRule: today,
      ruleToday: today,
    };
  }

  // 9. Official: income certificate validity (1 year / 12 months)
  if (
    mentionsIncomeCert &&
    /\b(1\s*year|one\s*year|12\s*month|valid)\b/.test(text)
  ) {
    const today = findRuleRef(rules, "income-validity", "in_force");
    return {
      result: today ? "official" : "not_found",
      matchedRule: today,
      ruleToday: today,
    };
  }

  // 10. Official: income certificate upload limit (100 KB / 10 pages)
  if (
    (mentionsIncomeCert || /upload/.test(text)) &&
    /\b100\s*kb\b/.test(text)
  ) {
    const today = findRuleRef(rules, "income-upload-limit", "in_force");
    return {
      result: today ? "official" : "not_found",
      matchedRule: today,
      ruleToday: today,
    };
  }

  return {
    result: "not_found",
    matchedRule: null,
    ruleToday: null,
  };
}

function getDetailValue(
  reading: ReadingInput,
  name: string
): unknown {
  const found = reading.details.find((d) => d.name === name);
  return found ? found.value : null;
}

function getDetailOriginal(
  reading: ReadingInput,
  name: string
): string | null {
  const found = reading.details.find((d) => d.name === name);
  return found ? found.original : null;
}

function extractFirstMatch(text: string, regex: RegExp): string | null {
  const m = text.match(regex);
  return m ? m[0].trim() : null;
}

function isOfficialHost(rawUrl: string, rules: RuleRecord[]): boolean {
  const cleaned = rawUrl.trim();
  if (!cleaned) return true;

  // Check exact rule URLs first (supports relative sample path "/sample-authority")
  for (const r of rules) {
    if (cleaned === r.url || cleaned.startsWith(`${r.url}/`)) {
      return true;
    }
  }

  try {
    const withScheme = /^https?:\/\//i.test(cleaned)
      ? cleaned
      : `https://${cleaned}`;
    const host = new URL(withScheme).hostname.toLowerCase();
    return (
      host === "gov.in" ||
      host.endsWith(".gov.in") ||
      host === "nic.in" ||
      host.endsWith(".nic.in")
    );
  } catch {
    return false;
  }
}

function findOfficialRuleForReading(
  reading: ReadingInput,
  rules: RuleRecord[]
): RuleRef | null {
  if (reading.docType === "form_2") {
    return findRuleRef(rules, "licence-form-2", "in_force");
  }
  if (reading.docType === "form_1") {
    return findRuleRef(rules, "licence-form-1", "in_force");
  }
  if (reading.docType === "form_1a") {
    return findRuleRef(rules, "licence-medical-age", "in_force");
  }
  if (reading.docType === "old_licence") {
    return findRuleRef(rules, "licence-old-licence", "in_force");
  }
  if (reading.docType === "income_certificate") {
    return findRuleRef(rules, "income-validity", "in_force");
  }
  if (reading.docType === "scholarship_notice") {
    return findRuleRef(rules, "scholarship-last-date", "in_force");
  }
  return null;
}

/**
 * P8 — Runs the 6-sign spam check on a `Reading` right after upload.
 * Plain code only. Never tells the user that a form is "safe".
 */
export function checkForm(
  reading: ReadingInput,
  rules: RuleRecord[] = SAMPLE_RULES
): FormCheck {
  const signs: FormCheckSign[] = [];
  const text = reading.text || "";
  const lower = text.toLowerCase();
  const officialRule = findOfficialRuleForReading(reading, rules);

  // Sign 1: asks_secret (OTP, password, PIN, card number, or already-masked tokens)
  const secretMatch = extractFirstMatch(
    text,
    /[^\n.!?]{0,40}\b(otp|\[otp\]|password|\[password\]|passcode|atm\s*pin|upi\s*pin|cvv|card\s*number|credit\s*card|debit\s*card)\b[^\n.!?]{0,40}/i
  );
  if (secretMatch) {
    signs.push({ sign: "asks_secret", found: secretMatch });
  }

  // Sign 2: personal_payment (personal UPI ID or payment to phone number)
  const upiMatch = extractFirstMatch(
    text,
    /[^\n.!?]{0,30}\b[a-zA-Z0-9._-]{2,}@(?!gmail\.com\b|yahoo\.com\b|outlook\.com\b|hotmail\.com\b|gov\.in\b|nic\.in\b|example\.com\b)[a-zA-Z][a-zA-Z0-9_-]{2,}\b[^\n.!?]{0,20}/i
  );
  const phonePayMatch = extractFirstMatch(
    text,
    /[^\n.!?]{0,30}\b(gpay|google\s*pay|phonepe|paytm|send\s*money\s*to|pay\s*to\s*number)\b[^\n.!?]{0,30}/i
  );
  if (upiMatch || phonePayMatch) {
    signs.push({
      sign: "personal_payment",
      found: (upiMatch ?? phonePayMatch) as string,
    });
  }

  // Sign 3: fee_differs (compared to official fee rule for known service)
  const feeValue = getDetailValue(reading, "fee_rupees");
  if (typeof feeValue === "number") {
    const feeRule =
      reading.docType === "form_2" ||
      reading.docType === "form_1" ||
      reading.docType === "form_1a" ||
      reading.docType === "old_licence"
        ? rules.find(
            (r) =>
              r.id === "licence-fee" &&
              r.status === "in_force" &&
              r.kind === "fee" &&
              "rupees" in r.value
          )
        : undefined;

    if (
      feeRule &&
      "rupees" in feeRule.value &&
      feeValue !== feeRule.value.rupees
    ) {
      signs.push({
        sign: "fee_differs",
        found:
          getDetailOriginal(reading, "fee_rupees") ?? `Rs. ${feeValue}`,
      });
    }
  }

  // Sign 4: address_unknown (web address not .gov.in / .nic.in and not in rules)
  const webAddress = getDetailValue(reading, "web_address");
  const urlsToCheck: string[] = [];
  if (typeof webAddress === "string" && webAddress.trim().length > 0) {
    urlsToCheck.push(webAddress.trim());
  }
  const inlineUrls = text.match(/\bhttps?:\/\/[^\s)>,]+/gi) ?? [];
  for (const u of inlineUrls) {
    if (!urlsToCheck.includes(u)) urlsToCheck.push(u);
  }
  for (const url of urlsToCheck) {
    if (!isOfficialHost(url, rules)) {
      signs.push({ sign: "address_unknown", found: url });
      break;
    }
  }

  // Sign 5: form_name_differs (contradicts official form number for known type)
  const formNumber = getDetailValue(reading, "form_number");
  if (typeof formNumber === "string" && formNumber.trim().length > 0) {
    const norm = formNumber.toLowerCase().replace(/\s+/g, " ").trim();
    const expectedMap: Record<string, string> = {
      form_2: "form 2",
      form_1: "form 1",
      form_1a: "form 1a",
    };
    const expected = expectedMap[reading.docType];
    if (expected && norm !== expected && norm !== expected.replace("form ", "")) {
      signs.push({
        sign: "form_name_differs",
        found: getDetailOriginal(reading, "form_number") ?? formNumber,
      });
    }
  }

  // Sign 6: pushes_to_hurry (pay immediately, short link, install app/APK)
  const hurryMatch = extractFirstMatch(
    text,
    /[^\n.!?]{0,30}\b(pay\s*(at\s*once|immediately|now|within\s*\d+\s*hours?)|immediately|right\s*now|act\s*now|urgent(ly)?|last\s*chance|blocked?\s*today|bit\.ly\/\S+|tinyurl\.com\/\S+|t\.co\/\S+|cutt\.ly\/\S+|install\s*(the\s*)?app|download\s*\S*\.apk|\.apk)\b[^\n.!?]{0,30}/i
  );
  if (hurryMatch || /\b(install|download)\s+our\s+app\b/i.test(lower)) {
    signs.push({
      sign: "pushes_to_hurry",
      found: hurryMatch ?? "Asks to install an app",
    });
  }

  // Decision table from HLT-AG-27_schema.md section 5
  const hasHighRisk = signs.some(
    (s) => s.sign === "asks_secret" || s.sign === "personal_payment"
  );
  let result: FormCheckResult;
  if (hasHighRisk || signs.length >= 2) {
    result = "warning";
  } else if (signs.length === 1) {
    result = "cannot_confirm";
  } else if (officialRule !== null) {
    result = "matches_official";
  } else {
    result = "cannot_confirm";
  }

  return {
    result,
    signs,
    officialRule,
  };
}

export * from "./types";

/**
 * Records that belong to the other three of us, copied field by field from our shared schema.
 * When one of these folders is in, replace its block here with an export from that folder.
 */
import type { Lang } from "@/components/words/languages";
import type { Weekday } from "@/lib/planner/dates";

// ---------- lib/rules (Pranav) ----------

export type Service = "scholarship" | "income_certificate" | "licence_renewal";
export type Place = "IN" | "IN-KL";
export type Paper =
  | "income_certificate"
  | "ration_card"
  | "old_licence"
  | "form_2"
  | "form_1"
  | "form_1a"
  | "photo"
  | "fee";
export type RuleStatus = "in_force" | "proposed" | "sources_differ";

export type Condition = {
  fact: "age" | "months_after_expiry" | "challan_history";
  is: "over" | "at_least" | "equal_to";
  value: number | boolean;
};
export type Office = { name: string; days: Weekday[]; closedDates: string[] };

type RuleValue =
  | { kind: "paper_needed"; value: { paper: Paper } }
  | { kind: "test_needed"; value: { test: "driving_test" } }
  | { kind: "time_window"; value: { monthsBefore: number; monthsAfter: number } }
  | { kind: "working_days"; value: { paper: Paper; days: number } }
  | { kind: "validity"; value: { paper: Paper; months: number } }
  | { kind: "fee"; value: { rupees: number } }
  | { kind: "where_to_get"; value: { paper: Paper; from: string; link: string } }
  | { kind: "upload_limit"; value: { kbPerPage: number; pagesPerFile: number } }
  | { kind: "last_date"; value: { notice: string; what: "college_date" | "last_date"; date: string } };

export type RuleRecord = {
  id: string;
  version: number;
  service: Service;
  place: Place;
  when: Condition[];
  plainRule: string;
  officialLine: string;
  officialLang: string;
  url: string;
  status: RuleStatus;
  startsOn: string | null;
  endsOn: string | null;
  lastChecked: string;
  office: Office | null;
  isSample: boolean;
} & RuleValue;

// ---------- lib/checks (Pranav) ----------

export type FormCheck = {
  result: "matches_official" | "cannot_confirm" | "warning";
  signs: {
    sign:
      | "asks_secret"
      | "personal_payment"
      | "fee_differs"
      | "address_unknown"
      | "form_name_differs"
      | "pushes_to_hurry";
    found: string;
  }[];
  officialRule: string | null;
};

// ---------- lib/language, lib/sources, lib/refusals (Kishan) ----------

export type LanguageFound = { lang: string; englishLetters: boolean; sure: "high" | "low" };
export type NameMatch = {
  first: string;
  second: string;
  result: "same" | "different" | "unsure";
  personSaid: boolean | null;
};
export type Translation = {
  original: string;
  from: string;
  to: Lang;
  text: string;
  numbersKept: boolean;
  review: "checked" | "beta";
};
export type SourceCard = {
  additionalEvidence?: string;
  source: string;
  officialLine: string;
  officialLang: string;
  translation: Translation | null;
  url: string | null;
  status: RuleStatus | null;
  lastChecked: string | null;
  beingChecked: boolean;
  confirmWithOffice: boolean;
  isSample: boolean;
};
export type RefusalCode =
  | "otp_or_password"
  | "submit_for_me"
  | "change_date"
  | "will_i_get_it"
  | "not_covered"
  | "need_help"
  | "fake_paper"
  | "bribe"
  | "hidden_instructions";

// ---------- lib/reading, lib/documents, lib/privacy, lib/ai (Savio) ----------

export type WhoAnswered = "saved" | "code" | "phone" | "gemma" | "flash_lite" | "groq" | "sarvam";
export type ErrorCode =
  | "visitor_limit"
  | "daily_limit"
  | "ai_off"
  | "file_too_big"
  | "file_type"
  | "bad_request"
  | "not_saved"
  | "login_failed";
export type Failure = { error: ErrorCode };

export type DocType = Paper | "scholarship_notice" | "other_form" | "unknown";
export type DetailName =
  | "title"
  | "college_date"
  | "last_date"
  | "certificate_from"
  | "fee_rupees"
  | "eligibility"
  | "papers"
  | "holder_name"
  | "issue_date"
  | "expiry_date"
  | "vehicle_class"
  | "birth_date"
  | "form_name"
  | "form_number"
  | "web_address";
export type Detail = {
  name: DetailName;
  value: string | number | string[] | null;
  original: string | null;
  lang: string;
  sure: "high" | "low";
  confirmed: boolean;
};
export type Reading = {
  docType: DocType;
  docLang: string;
  pages: number;
  readable: boolean;
  readBy: WhoAnswered;
  noticeId: string | null;
  details: Detail[];
  text: string;
  isSample: boolean;
};
export type DocumentCheck = {
  paper: Paper;
  result: "ready" | "fix" | "ask_person";
  reasons: ("wrong_type" | "name_differs" | "not_readable" | "expired")[];
  expiresOn: string | null;
  checkedFor: string;
  nameMatch: NameMatch | null;
};
export type MaskedText = { text: string; hidden: ("otp" | "aadhaar" | "password")[] };
export type AiRequest = {
  job: "read" | "pick" | "write" | "translate" | "warn";
  lang: Lang | null;
  text: string | null;
  options: string[];
  rules: string[];
  image: string | null;
  visitorId: string;
};
export type AiAnswer = { text: string | null; reading: Reading | null; answeredBy: WhoAnswered; left: number };
export type Sample = {
  id: string;
  title: string;
  docType: DocType;
  docLang: string;
  file: string;
  readingFile: string;
  rightAnswers: { name: DetailName; value: Detail["value"] }[];
};

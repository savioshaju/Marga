import { hidePrivate } from "@/lib/privacy";
import type { DocType, Reading, WhoAnswered } from "./types";

export const VALID_DOC_TYPES = new Set<DocType>([
  "old_licence",
  "income_certificate",
  "form_1",
  "form_1a",
  "form_2",
  "fee_receipt",
  "photo",
  "scholarship_notice",
  "other_form",
  "unknown",
]);

const VALID_DETAIL_NAMES = new Set([
  "title",
  "college_date",
  "last_date",
  "certificate_from",
  "fee_rupees",
  "eligibility",
  "papers",
  "holder_name",
  "issue_date",
  "expiry_date",
  "birth_date",
  "vehicle_class",
  "form_name",
  "form_number",
  "web_address",
]);

const DETAIL_NAME_ALIASES: Record<string, string> = {
  name: "holder_name",
  full_name: "holder_name",
  applicant_name: "holder_name",
  dob: "birth_date",
  date_of_birth: "birth_date",
  expiry: "expiry_date",
  valid_till: "expiry_date",
  issued: "issue_date",
  deadline: "last_date",
  fee: "fee_rupees",
  documents: "papers",
  required_documents: "papers",
};

export interface ExtractedDocumentJson {
  type: DocType | null;
  name: string | null;
  birthDate: string | null;
  expiry: string | null;
  deadline: string | null;
  fee: number | null;
  documents: string[];
  formStatus: "blank" | "partially_filled" | "filled" | null;
  filledFields: string[];
  missingFields: string[];
  readable: boolean;
}

export function isValidIsoDate(val: unknown): val is string {
  if (typeof val !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const d = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === val;
}

export function normalizeDocType(val: unknown): DocType | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim() as DocType;
  return VALID_DOC_TYPES.has(trimmed) ? trimmed : "unknown";
}

function toStringArray(val: unknown, maxItems = 30): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item) => item !== null && item !== undefined)
    .map((item) => hidePrivate(String(item).trim()).text)
    .filter(Boolean)
    .slice(0, maxItems);
}

/**
 * Runtime validator for untrusted Gemini JSON output in /api/read-document.
 */
export function validateExtractedDocumentJson(
  raw: unknown
): ExtractedDocumentJson {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid JSON object returned by model");
  }

  const obj = raw as Record<string, unknown>;
  const formStatus =
    obj.formStatus === "blank" ||
    obj.formStatus === "partially_filled" ||
    obj.formStatus === "filled"
      ? obj.formStatus
      : null;

  const fee =
    typeof obj.fee === "number" && Number.isFinite(obj.fee) && obj.fee >= 0
      ? obj.fee
      : null;

  return {
    type: normalizeDocType(obj.type),
    name:
      typeof obj.name === "string" && obj.name.trim()
        ? hidePrivate(obj.name.trim()).text
        : null,
    birthDate: isValidIsoDate(obj.birthDate) ? obj.birthDate : null,
    expiry: isValidIsoDate(obj.expiry) ? obj.expiry : null,
    deadline: isValidIsoDate(obj.deadline) ? obj.deadline : null,
    fee,
    documents: toStringArray(obj.documents),
    formStatus,
    filledFields: toStringArray(obj.filledFields),
    missingFields: toStringArray(obj.missingFields),
    readable: obj.readable !== false,
  };
}

/**
 * Runtime validator for Reading JSON returned by askAi({ job: "read" }).
 */
export function validateReading(
  raw: unknown,
  who: WhoAnswered,
  pages = 1
): Reading | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const docType = normalizeDocType(obj.docType) ?? "unknown";
  const docLang =
    typeof obj.docLang === "string" && obj.docLang.trim()
      ? obj.docLang.trim().slice(0, 12)
      : "en";

  const details = Array.isArray(obj.details)
    ? obj.details
        .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
        .map((d) => {
          const rawName = String(d.name ?? "").trim().toLowerCase();
          const mappedName = DETAIL_NAME_ALIASES[rawName] ?? rawName;
          return {
            name: mappedName,
            value:
              d.value === null ||
              typeof d.value === "string" ||
              typeof d.value === "number" ||
              Array.isArray(d.value)
                ? (d.value as string | number | string[] | null)
                : null,
            original: d.original != null ? String(d.original) : null,
            lang: typeof d.lang === "string" ? d.lang : docLang,
            sure: (d.sure === "low" ? "low" : "high") as "high" | "low",
            confirmed: false,
          };
        })
        .filter((d) => VALID_DETAIL_NAMES.has(d.name))
    : [];

  return {
    docType,
    docLang,
    pages,
    readable: obj.readable !== false,
    readBy: who,
    noticeId: null,
    details,
    text: hidePrivate(String(obj.text ?? "")).text,
    isSample: false,
  };
}

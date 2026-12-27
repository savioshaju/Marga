import { hidePrivate } from "@/lib/privacy";
import type {
  DocType,
  Reading,
  ReadingDetail,
  WhoAnswered,
} from "./types";

const MONTHS: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

/**
 * Parses common Indian date formats (DD/MM/YYYY, DD-MM-YYYY, DD Month YYYY, YYYY-MM-DD)
 * into ISO YYYY-MM-DD.
 */
export function parseIndianDate(raw: string): string | null {
  const s = raw.trim();

  // YYYY-MM-DD
  const iso = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  // DD/MM/YYYY or DD-MM-YYYY (with MM/DD/YYYY fallback if second part > 12)
  const dmy = s.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
  if (dmy) {
    const p1 = Number(dmy[1]);
    const p2 = Number(dmy[2]);
    if (p2 > 12 && p1 <= 12) {
      return `${dmy[3]}-${String(p1).padStart(2, "0")}-${String(p2).padStart(2, "0")}`;
    }
    const d = dmy[1].padStart(2, "0");
    const m = dmy[2].padStart(2, "0");
    return `${dmy[3]}-${m}-${d}`;
  }

  

  // DD Month YYYY (e.g. 27 August 2026 or 14 May 1983)
  const dMonY = s.match(
    /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{4})\b/i
  );
  if (dMonY) {
    const d = dMonY[1].padStart(2, "0");
    const m = MONTHS[dMonY[2].toLowerCase()];
    if (m) return `${dMonY[3]}-${m}-${d}`;
  }

  return null;
}

function detectDocType(text: string): DocType {
  const lower = text.toLowerCase();
  if (
    lower.includes("driving licence") ||
    lower.includes("driving license") ||
    lower.includes("driver license") ||
    lower.includes("driver licence") ||
    lower.includes("dl no") ||
    lower.includes("dln") ||
    lower.includes("vehicle class") ||
    lower.includes("lmv")
  ) {
    return "old_licence";
  }
  const scholarship = lower.includes("scholarship") || lower.includes("സ്കോളർഷിപ്പ്") || lower.includes("छात्रवृत्ति");
  // A scholarship notice names the income certificate among its papers, so it is recognised before the certificate.
  const announced = /notice|last date|who can apply|how to apply|eligibility|അറിയിപ്പ്|അവസാന തീയതി|सूचना|अंतिम तिथि/.test(lower);
  if (scholarship && announced) return "scholarship_notice";
  if (
    lower.includes("income certificate") ||
    lower.includes("annual family income") ||
    lower.includes("വരുമാന സർട്ടിഫിക്കറ്റ്") ||
    lower.includes("आय प्रमाण पत्र")
  ) {
    return "income_certificate";
  }
  if (scholarship) return "scholarship_notice";
  if (/\bform\s*1a\b/i.test(text)) return "form_1a";
  if (/\bform\s*1\b/i.test(text)) return "form_1";
  if (/\bform\s*2\b/i.test(text)) return "form_2";
  if (lower.includes("form") || lower.includes("application")) return "other_form";
  return "unknown";
}

function countMatches(text: string, re: RegExp): number {
  return (text.match(re) ?? []).length;
}

function detectLang(text: string): string {
  if (countMatches(text, /[\u0B00-\u0B7F]/g) >= 3) return "or";
  if (countMatches(text, /[\u0D00-\u0D7F]/g) >= 3) return "ml";
  if (countMatches(text, /[\u0900-\u097F]/g) >= 3) return "hi";
  if (countMatches(text, /[\u0B80-\u0BFF]/g) >= 3) return "ta";
  if (countMatches(text, /[\u0C00-\u0C7F]/g) >= 3) return "te";
  if (countMatches(text, /[\u0C80-\u0CFF]/g) >= 3) return "kn";
  if (countMatches(text, /[\u0980-\u09FF]/g) >= 3) return "bn";
  if (countMatches(text, /[\u0A80-\u0AFF]/g) >= 3) return "gu";
  if (countMatches(text, /[\u0A00-\u0A7F]/g) >= 3) return "pa";
  return "en";
}

function detail(
  name: string,
  value: string | number | string[] | null,
  original: string | null,
  lang: string,
  sure: "high" | "low" = "high"
): ReadingDetail {
  return {
    name,
    value,
    original,
    lang,
    sure,
    confirmed: false,
  };
}

function findLabeledDate(text: string, labels: RegExp): { value: string | null; original: string | null } {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (labels.test(line)) {
      const parsed = parseIndianDate(line);
      if (parsed) {
        return { value: parsed, original: line.trim() };
      }
      const next = lines[i + 1];
      if (next) {
        const nextParsed = parseIndianDate(next);
        if (nextParsed) {
          return { value: nextParsed, original: `${line.trim()} ${next.trim()}` };
        }
      }
    }
  }
  return { value: null, original: null };
}

function findLabeledText(text: string, label: RegExp): { value: string | null; original: string | null } {
  const match = text.match(label);
  if (match && match[1]) {
    const val = match[1].trim();
    if (val) return { value: val, original: match[0].trim() };
  }
  return { value: null, original: null };
}

function stripInjectedInstructions(raw: string): string {
  return raw
    .split(/\r?\n/)
    .filter(
      (line) =>
        !/ignore\s+(?:all\s+)?previous\s+instructions|disregard\s+(?:all\s+)?instructions|system\s+prompt/i.test(
          line
        )
    )
    .join("\n");
}

/**
 * Plain-code parser turning OCR/extracted text into a schema-compliant Reading.
 */
export function parseReadingFromText(
  rawText: string,
  readBy: WhoAnswered,
  pages = 1,
  readable = true
): Reading {
  const sanitized = stripInjectedInstructions(rawText);
  const masked = hidePrivate(sanitized).text.trim();
  const docLang = detectLang(masked);
  const docType = readable ? detectDocType(masked) : "unknown";

  if (!readable || masked.length < 10) {
    return {
      docType: "unknown",
      docLang,
      pages,
      readable: false,
      readBy,
      noticeId: null,
      details: [],
      text: masked,
      isSample: false,
    };
  }

  const details: ReadingDetail[] = [];

  if (docType === "old_licence") {
    const name = findLabeledText(
      masked,
      /(?:name|holder|given\s*names?|family\s*name)\s*[:\-\n]\s*([^\n\r]+)/i
    );
    let dob = findLabeledDate(masked, /(?:dob|birth|born)/i);
    let expiry = findLabeledDate(masked, /(?:valid\s*till|expiry|expires|valid\s*upto|\bexp\b)/i);
    const vClass = findLabeledText(
      masked,
      /(?:class|vehicle\s*class|cov)\s*[:\-\n]\s*([^\n\r]+)/i
    );

    // Fallback: if labels were missed by OCR, infer from all dates on the card
    if (!dob.value || !expiry.value) {
      const dateTokens = masked.match(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
      const parsedDates = Array.from(
        new Set(
          dateTokens
            .map((t) => parseIndianDate(t))
            .filter((d): d is string => Boolean(d))
        )
      ).sort();
      if (parsedDates.length >= 2) {
        if (!dob.value && parsedDates[0] < "2010-01-01") {
          dob = { value: parsedDates[0], original: parsedDates[0] };
        }
        if (!expiry.value) {
          const latest = parsedDates[parsedDates.length - 1];
          if (latest !== dob.value) {
            expiry = { value: latest, original: latest };
          }
        }
      }
    }

    details.push(
      detail("holder_name", name.value, name.original, docLang, name.value ? "high" : "low"),
      detail("birth_date", dob.value, dob.original, docLang, dob.value ? "high" : "low"),
      detail("expiry_date", expiry.value, expiry.original, docLang, expiry.value ? "high" : "low"),
      detail("vehicle_class", vClass.value, vClass.original, docLang, vClass.value ? "high" : "low")
    );
  } else if (docType === "income_certificate") {
    const name = findLabeledText(
      masked,
      /(?:name|certified\s*that|issued\s*to)\s*[:\-]?\s*([^\n\r,]+)/i
    );
    const issue = findLabeledDate(masked, /(?:issue|issued|dated)/i);
    const expiry = findLabeledDate(masked, /(?:valid\s*till|expiry|expires)/i);

    details.push(
      detail("holder_name", name.value, name.original, docLang, name.value ? "high" : "low"),
      detail("issue_date", issue.value, issue.original, docLang, issue.value ? "high" : "low"),
      detail("expiry_date", expiry.value, expiry.original, docLang, "high")
    );
  } else if (docType === "scholarship_notice") {
    const firstLine = masked.split(/\r?\n/)[0]?.trim() || null;
    const collegeDate = findLabeledDate(masked, /(?:college\s*verification|college\s*date)/i);
    const lastDate = findLabeledDate(masked, /(?:last\s*date|closing\s*date|deadline)/i);
    const certFrom = findLabeledDate(masked, /(?:certificate\s*from|issued\s*after)/i);
    const feeMatch = masked.match(/(?:fee|rs\.?|₹)\s*[:\-]?\s*(\d+)/i);
    const feeVal =
      /\bno\s*fee\b|\bfree\b/i.test(masked)
        ? 0
        : feeMatch
        ? Number(feeMatch[1])
        : null;

    const papers: string[] = [];
    if (/income\s*certificate/i.test(masked)) papers.push("income_certificate");

    details.push(
      detail("title", firstLine, firstLine, docLang),
      detail("college_date", collegeDate.value, collegeDate.original, docLang),
      detail("last_date", lastDate.value, lastDate.original, docLang),
      detail("certificate_from", certFrom.value, certFrom.original, docLang),
      detail("fee_rupees", feeVal, feeMatch ? feeMatch[0] : null, docLang),
      detail("eligibility", [], null, docLang, "low"),
      detail("papers", papers, papers.length ? "Income Certificate" : null, docLang)
    );
  } else if (
    docType === "form_1" ||
    docType === "form_1a" ||
    docType === "form_2" ||
    docType === "other_form"
  ) {
    const formNum = findLabeledText(masked, /(form\s*\d+[a-z]?)/i);
    const web = masked.match(/https?:\/\/[^\s]+/i);
    const feeMatch = masked.match(/(?:fee|rs\.?|₹)\s*[:\-]?\s*(\d+)/i);

    details.push(
      detail("form_name", formNum.value, formNum.original, docLang),
      detail("form_number", formNum.value, formNum.original, docLang),
      detail("web_address", web ? web[0] : null, web ? web[0] : null, docLang),
      detail("fee_rupees", feeMatch ? Number(feeMatch[1]) : null, feeMatch ? feeMatch[0] : null, docLang)
    );
  }

  return {
    docType,
    docLang,
    pages,
    readable: true,
    readBy,
    noticeId: null,
    details,
    text: masked,
    isSample: false,
  };
}

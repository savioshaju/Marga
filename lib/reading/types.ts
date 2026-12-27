export type DocType =
  | "old_licence"
  | "income_certificate"
  | "form_1"
  | "form_1a"
  | "form_2"
  | "fee_receipt"
  | "photo"
  | "scholarship_notice"
  | "other_form"
  | "unknown";

export type WhoAnswered =
  | "saved"
  | "code"
  | "phone"
  | "gemma"
  | "flash_lite"
  | "groq"
  | "sarvam";

export interface ReadingDetail {
  name: string;
  value: string | number | string[] | null;
  original: string | null;
  lang: string;
  sure: "high" | "low";
  confirmed: boolean;
}

export interface Reading {
  docType: DocType;
  docLang: string;
  pages: number;
  readable: boolean;
  readBy: WhoAnswered;
  noticeId: string | null;
  details: ReadingDetail[];
  text: string;
  isSample: boolean;
}

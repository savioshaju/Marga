import type { PaperCode } from "@/lib/rules/types";

export type AnswerLanguage =
  | "en"
  | "hi"
  | "ta"
  | "te"
  | "kn"
  | "ml"
  | "bn"
  | "mr"
  | "gu"
  | "pa"
  | "or";

export type PhoneChannel = "sms" | "whatsapp";

export interface ReminderItem {
  paper: PaperCode;
  lastSafeDay: string;
}

export interface ReminderRequest {
  lang: AnswerLanguage;
  email: string | null;
  phone: string | null;
  phoneBy: PhoneChannel | null;
  agreed: boolean;
  items: ReminderItem[];
}

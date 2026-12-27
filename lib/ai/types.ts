import type { Reading, WhoAnswered } from "@/lib/reading/types";

export type { WhoAnswered };

export type AiJob = "read" | "pick" | "write" | "translate" | "warn";

export type AiErrorCode =
  | "visitor_limit"
  | "daily_limit"
  | "ai_off"
  | "file_too_big"
  | "file_type";

export interface AiRequest {
  job: AiJob;
  lang: string | null;
  text: string | null;
  options: string[];
  rules: string[];
  image: string | null;
  visitorId: string;
}

export interface AiAnswer {
  text: string | null;
  reading: Reading | null;
  answeredBy: WhoAnswered;
  left: number;
}

export class AiError extends Error {
  code: AiErrorCode;

  constructor(code: AiErrorCode, message?: string) {
    super(message ?? code);
    this.name = "AiError";
    this.code = code;
  }
}

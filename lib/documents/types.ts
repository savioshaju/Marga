import type { DocType } from "@/lib/reading/types";

export interface NameMatch {
  first: string;
  second: string;
  result: "same" | "different" | "unsure";
  personSaid: boolean | null;
}

export type FixReason =
  | "wrong_type"
  | "name_differs"
  | "not_readable"
  | "expired";

export interface DocumentCheck {
  paper: DocType;
  result: "ready" | "fix" | "ask_person";
  reasons: FixReason[];
  expiresOn: string | null;
  checkedFor: string;
  nameMatch: NameMatch | null;
}

export interface ShrunkFile {
  pages: number;
  kbPerPage: number[];
  limitRule: string;
  fits: boolean;
}

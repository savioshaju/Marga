import type { RuleRef } from "@/lib/rules/types";

export type MessageCheckResult = "official" | "proposed" | "not_found";

export interface MessageCheck {
  result: MessageCheckResult;
  matchedRule: RuleRef | null;
  ruleToday: RuleRef | null;
}

export type FormCheckResult =
  | "matches_official"
  | "cannot_confirm"
  | "warning";

export type SpamSignCode =
  | "asks_secret"
  | "personal_payment"
  | "fee_differs"
  | "address_unknown"
  | "form_name_differs"
  | "pushes_to_hurry";

export interface FormCheckSign {
  sign: SpamSignCode;
  found: string;
}

export interface FormCheck {
  result: FormCheckResult;
  signs: FormCheckSign[];
  officialRule: RuleRef | null;
}

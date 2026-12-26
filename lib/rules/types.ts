export type ServiceCode =
  | "scholarship"
  | "income_certificate"
  | "licence_renewal";

export type PlaceCode = "IN" | "IN-KL";

export type PaperCode =
  | "income_certificate"
  | "ration_card"
  | "old_licence"
  | "form_2"
  | "form_1"
  | "form_1a"
  | "photo"
  | "fee";

export type RuleStatus = "in_force" | "proposed" | "sources_differ";

export type RuleKind =
  | "paper_needed"
  | "test_needed"
  | "time_window"
  | "working_days"
  | "validity"
  | "fee"
  | "where_to_get"
  | "upload_limit"
  | "last_date";

export type RuleWhenFact = "age" | "months_after_expiry" | "challan_history";

export type RuleWhenOperator = "over" | "at_least" | "equal_to";

export interface RuleWhen {
  fact: RuleWhenFact;
  is: RuleWhenOperator;
  value: number | boolean;
}

export type DayOfWeek = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface RuleOffice {
  name: string;
  days: DayOfWeek[];
  closedDates: string[];
}

export type RuleValue =
  | { paper: PaperCode }
  | { test: "driving_test" }
  | { monthsBefore: number; monthsAfter: number }
  | { paper: PaperCode; days: number }
  | { paper: PaperCode; months: number }
  | { rupees: number }
  | { paper: PaperCode; from: string; link: string }
  | { kbPerPage: number; pagesPerFile: number }
  | { notice: string; what: "college_date" | "last_date"; date: string };

export type RuleRef = `${string}@${number}`;

export interface RuleRecord {
  id: string;
  version: number;
  service: ServiceCode;
  place: PlaceCode;
  kind: RuleKind;
  when: RuleWhen[];
  value: RuleValue;
  plainRule: string;
  officialLine: string;
  officialLang: string;
  url: string;
  status: RuleStatus;
  startsOn: string | null;
  endsOn: string | null;
  lastChecked: string;
  office: RuleOffice | null;
  isSample: boolean;
}

export interface RuleState {
  rule: RuleRef;
  lastChecked: string;
  beingChecked: boolean;
  confirmWithOffice: boolean;
}

export interface SampleChange {
  oldRule: RuleRef;
  newRule: RuleRef;
  oldLine: string;
  newLine: string;
  newDate: string;
  approvedOn: string | null;
}

export type ChangeNoteEffect =
  | "paper_added"
  | "paper_removed"
  | "day_moved"
  | "test_added"
  | "test_removed"
  | "fee_changed";

export interface ChangeNote {
  effect: ChangeNoteEffect;
  paper: PaperCode | null;
  oldRule: RuleRef | null;
  newRule: RuleRef;
  before: string | number | null;
  after: string | number | null;
}

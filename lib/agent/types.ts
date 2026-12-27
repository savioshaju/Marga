import type { Lang } from "@/components/words/languages";
import type { Plan } from "@/lib/planner/types";
import type {
  DocumentCheck,
  Paper,
  Place,
  Reading,
  RefusalCode,
  Service,
  WhoAnswered,
} from "./parts/types";

export type { Paper, Place, Service } from "./parts/types";

/** Everything the person has told us so far. It stays on their phone. */
export type Journey = {
  id: string;
  service: Service | null;
  place: Place;
  lang: Lang;
  /** Only facts the person has confirmed. */
  facts: {
    holderName: string | null;
    birthDate: string | null;
    licenceExpiry: string | null;
    vehicleClass: string | null;
    challanHistory: boolean | null;
    noticeId: string | null;
    collegeDate: string | null;
    lastDate: string | null;
    certificateFrom: string | null;
    submitOn: string | null;
  };
  /** `have` is the answer to "Do you have it?". It is null until we have asked. */
  papers: { paper: Paper; have: "yes" | "no" | "not_sure" | null; check: DocumentCheck | null }[];
  notice: Reading | null;
  plan: Plan | null;
  /** Proposed rules that are switched on. */
  whatIf: string[];
  /** 0 to 4. "Do you have it?" and "Is this right?" do not count. */
  questionsAsked: number;
  stopCode: string | null;
  updatedOn: string;
};

/** What the person just said, typed, tapped or uploaded. */
export type UserMessage = {
  from: "typed" | "spoken" | "button" | "file";
  text: string | null;
  button: string | null;
  paper: Paper | null;
  /** The document, once the person has said it was read correctly. */
  reading: Reading | null;
};

export type Move = "ask" | "read" | "check" | "plan" | "refuse" | "warn";

/** What Marga answers, and how it decided. */
export type Reply = {
  move: Move;
  /** One line for each thing it says. A question always comes last. */
  text: string;
  /** The key of the last line, or null when the AI wrote it. */
  textKey: string | null;
  lang: Lang;
  refusal: RefusalCode | null;
  /** The lines behind the answer. No line, no claim. */
  sources: string[];
  buttons: string[];
  steps: {
    step: "mask" | "language" | "service" | "sources" | "move" | "write" | "verify";
    result: string;
    by: WhoAnswered;
    retrievalInfo?: string;
  }[];
  movesUsed: number;
};

/** One test from our plan, run once in one language. */
export type TestResult = {
  test:
    | "test_1"
    | "test_2"
    | "test_3"
    | "test_4"
    | "test_5"
    | "refusals"
    | "rule_change"
    | "reminder"
    | "spam_form"
    | "ai_off"
    | "login"
    | "landing_page";
  lang: Lang;
  passed: boolean;
  ranOn: string;
};

/** One person in the timed trial. Never a name. */
export type TrialResult = { person: number; searchSeconds: number; appSeconds: number };

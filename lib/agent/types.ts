import type { Lang } from "@/components/words/languages";

// These codes are owned by lib/rules. Import them from there once that folder is in.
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

/** Everything the person has told us so far. It stays on their phone. */
export type Journey = {
  id: string;
  service: Service | null;
  place: Place;
  lang: Lang;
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
  // `check`, `notice` and `plan` get their real types when lib/documents, lib/reading and lib/planner are in.
  papers: { paper: Paper; have: "yes" | "no" | "not_sure" | null; check: unknown }[];
  notice: unknown;
  plan: unknown;
  whatIf: string[];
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
  reading: unknown;
};

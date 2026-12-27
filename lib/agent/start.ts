import type { Paper, UserMessage } from "./types";

/** What someone did on one page that the next page should carry on with. */
export type Start = {
  /** Something to answer at once: a question, or a document the person has already said was read correctly. */
  message: UserMessage | null;
  open: "microphone" | "camera" | null;
  /** The paper that the photo or the sample is for, when Marga asked for one. */
  paper: Paper | null;
  /** One of our sample documents, such as "sample-05". Marga first asks whether it was read correctly. */
  sample: string | null;
};

// Kept in memory only. A question can hold private details, so it never goes into the page address or storage.
let start: Start | null = null;

export function setStart(next: Partial<Start>): void {
  start = { message: null, open: null, paper: null, sample: null, ...next };
}

export function readStart(): Start | null {
  return start;
}

export function clearStart(): void {
  start = null;
}

import type { UserMessage } from "./types";

/** What someone did on one page that the next page should carry on with. */
export type Start = {
  message: UserMessage | null;
  open: "microphone" | "camera" | null;
};

// Kept in memory only. A question can hold private details, so it never goes into the page address or storage.
let start: Start | null = null;

export function setStart(next: Partial<Start>): void {
  start = { message: null, open: null, ...next };
}

export function readStart(): Start | null {
  return start;
}

export function clearStart(): void {
  start = null;
}

export function typed(text: string): UserMessage {
  return { from: "typed", text, button: null, paper: null, reading: null };
}

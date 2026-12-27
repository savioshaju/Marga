import type { Paper, Reading } from "./parts/types";
import type { UserMessage } from "./types";

export const typed = (text: string): UserMessage => ({ from: "typed", text, button: null, paper: null, reading: null });

export const spoken = (text: string): UserMessage => ({ ...typed(text), from: "spoken" });

export const tap = (button: string, paper: Paper | null = null, text: string | null = null): UserMessage => ({
  from: "button",
  text,
  button,
  paper,
  reading: null,
});

/** A document that the person has just said was read correctly. */
export const shown = (reading: Reading, paper: Paper | null = null): UserMessage => ({
  from: "file",
  text: null,
  button: null,
  paper,
  reading: { ...reading, details: reading.details.map((detail) => ({ ...detail, confirmed: true })) },
});

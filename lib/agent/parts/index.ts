/**
 * The only door between this folder and the parts of the other three of us.
 *
 * Each line gives an example with the same name, input and output as the real part in our shared schema.
 * To join a real part, change its line, for example:
 *     export { hidePrivate } from "@/lib/privacy";
 * and delete the example file. Nothing else has to change.
 */
export { findLanguage, getText, matchNames, toDate } from "@/language-demo/lib/language"; // lib/language, Kishan
export { checkAnswer, getSource } from "@/lib/rag/Cards"; // lib/sources, Kishan
export { findRefusal } from "@/lib/rag/Safety"; // lib/refusals, Kishan
export { listen } from "@/language-demo/lib/voice"; // lib/voice, Kishan
export { askAi } from "./ai"; // lib/ai, Savio
export { hidePrivate } from "./privacy"; // lib/privacy, Savio
export { checkDocument, pictureOf, readSample, samples } from "./documents"; // lib/documents, Savio
export { getRules, officeLanguage, officeToApplyAt, proposedRules } from "./rules"; // lib/rules, Pranav
export { checkForm } from "@/lib/checks"; // lib/checks, Pranav
export type * from "./types";

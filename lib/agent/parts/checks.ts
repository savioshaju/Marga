import type { FormCheck, Reading } from "./types";

const forms = ["form_1", "form_1a", "form_2", "other_form"];
const official = /\.(gov|nic)\.in\/?$/i;

const patterns: [FormCheck["signs"][number]["sign"], RegExp][] = [
  ["asks_secret", /[^\n]*(?:enter|share|send|type)[^\n]{0,30}(?:otp|password|pin\b|card number)[^\n]*/i],
  ["personal_payment", /[^\n]*(?:pay|send|transfer)[^\n]{0,40}(?:[\w.-]+@[a-z]+|\b\d{10}\b)[^\n]*/i],
  ["pushes_to_hurry", /[^\n]*(?:within \d+ minutes|immediately|at once|install (?:this|the|our) app)[^\n]*/i],
];

/** Looks for the signs of a spam form, before any detail on it is used. It never says that a form is safe. */
export function checkForm(reading: Reading): FormCheck {
  const signs: FormCheck["signs"] = [];
  if (!forms.includes(reading.docType)) return { result: "cannot_confirm", signs, officialRule: null };

  for (const [sign, pattern] of patterns) {
    const found = reading.text.match(pattern)?.[0];
    if (found) signs.push({ sign, found: found.trim() });
  }
  const address = reading.details.find((detail) => detail.name === "web_address")?.value;
  if (typeof address === "string" && !official.test(address)) signs.push({ sign: "address_unknown", found: address });

  const serious = signs.some(({ sign }) => sign === "asks_secret" || sign === "personal_payment");
  if (serious || signs.length >= 2) return { result: "warning", signs, officialRule: null };
  const known = signs.length === 0 && reading.docType === "form_2";
  return { result: known ? "matches_official" : "cannot_confirm", signs, officialRule: known ? "licence-form-2@1" : null };
}

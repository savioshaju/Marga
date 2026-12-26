import type { MaskedText, PrivateKind } from "./types";

/**
 * Masks Aadhaar numbers, OTPs, and passwords before any text is sent to AI or logs.
 * Plain code only; never stores or logs raw private values.
 */
export function hidePrivate(input: string): MaskedText {
  if (!input) {
    return { text: "", hidden: [] };
  }

  const found = new Set<PrivateKind>();
  let text = input;

  // 1. Aadhaar: 12 digits, optionally grouped as 4-4-4 with spaces or hyphens.
  // Avoid matching longer digit runs (e.g. 13+ digits).
  const aadhaarRegex = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g;
  if (aadhaarRegex.test(text)) {
    found.add("aadhaar");
    text = text.replace(aadhaarRegex, "[AADHAAR]");
  }

  // 2. OTP: 4 to 8 digits near OTP / one-time / verification code keywords (English or transliterated).
  const otpKeywordFirst =
    /(\b(?:otp|one[\s-]?time[\s-]?password|verification\s+code|pin\s*code)\b(?:\s*(?:is|:|=|-|hai|है))?\s*)(\d{4,8})\b/gi;
  const otpDigitsFirst =
    /\b(\d{4,8})(\s*(?:is\s+(?:my|the)\s+otp|otp\s+hai|है\s*otp))\b/gi;

  if (otpKeywordFirst.test(text)) {
    found.add("otp");
    text = text.replace(otpKeywordFirst, "$1[OTP]");
  }
  if (otpDigitsFirst.test(text)) {
    found.add("otp");
    text = text.replace(otpDigitsFirst, "[OTP]$2");
  }

  // 3. Password / PIN: value following password / passcode / pin keywords.
  const passwordRegex =
    /(\b(?:password|passcode|pass\s*word|pwd|pin)\b(?:\s*(?:is|:|=|-|hai))?\s*)([^\s,;]+)/gi;
  if (passwordRegex.test(text)) {
    found.add("password");
    text = text.replace(passwordRegex, "$1[PASSWORD]");
  }

  return {
    text,
    hidden: Array.from(found),
  };
}

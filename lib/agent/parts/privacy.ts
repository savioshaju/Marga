import { plainDigits } from "./language";
import type { MaskedText } from "./types";

const otp = "otp|one[- ]time password|ओटीपी|ഒടിപി|ஓடிபி|ఓటీపీ|ఓటిపి|ಒಟಿಪಿ|ওটিপি|ઓટીપી|ଓଟିପି|ਓਟੀਪੀ";
const password = "password|passcode|पासवर्ड|പാസ്‌?വേഡ്|கடவுச்சொல்|పాస్‌?వర్డ్|ಪಾಸ್‌?ವರ್ಡ್|পাসওয়ার্ড|પાસવર્ડ|ਪਾਸਵਰਡ";

/** Hides OTPs, passwords and Aadhaar numbers before any other part sees the text. */
export function hidePrivate(text: string): MaskedText {
  const hidden = new Set<MaskedText["hidden"][number]>();
  const hide = (what: MaskedText["hidden"][number], mark: string) => () => {
    hidden.add(what);
    return mark;
  };
  const code = "\\d(?:[ -]?\\d){3,7}(?!\\d)"; // 482913, 482 913 or 482-913
  const masked = plainDigits(text)
    .replace(new RegExp(`(?<=(?:${otp})[^\\d\\n]{0,24})${code}`, "giu"), hide("otp", "[OTP]"))
    .replace(new RegExp(`(?<!\\d)${code}(?=[^\\d\\n]{0,16}(?:${otp}))`, "giu"), hide("otp", "[OTP]"))
    .replace(
      new RegExp(
        // "password is" and any word, or "password" and a word with a digit or a sign in it
        `(?<=(?:${password})\\s*(?:is|hai|:|=|है|ആണ്)\\s*)\\S+|(?<=(?:${password})\\s+)(?=\\S*[\\d@#$%&*!])\\S{4,}`,
        "giu",
      ),
      hide("password", "[PASSWORD]"),
    )
    .replace(/(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)/g, hide("aadhaar", "[AADHAAR]"));
  return { text: masked, hidden: [...hidden] };
}

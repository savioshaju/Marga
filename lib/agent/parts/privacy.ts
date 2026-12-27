import { plainDigits } from "./language";
import type { MaskedText } from "./types";

const otp = "otp|one[- ]time password|ओटीपी|ഒടിപി|ஓடிபி|ఓటీపీ|ఓటిపి|ಒಟಿಪಿ|ওটিপি|ઓટીપી|ਓਟੀਪੀ";
const password = "password|passcode|पासवर्ड|പാസ്‌?വേഡ്|கடவுச்சொல்|పాస్‌?వర్డ్|ಪಾಸ್‌?ವರ್ಡ್|পাসওয়ার্ড|પાસવર્ડ|ਪਾਸਵਰਡ";

/** Hides OTPs, passwords and Aadhaar numbers before any other part sees the text. */
export function hidePrivate(text: string): MaskedText {
  const hidden = new Set<MaskedText["hidden"][number]>();
  const hide = (what: MaskedText["hidden"][number], mark: string) => (_: string, before = "", __ = "", after = "") => {
    hidden.add(what);
    return `${before}${mark}${after}`;
  };
  const masked = plainDigits(text)
    .replace(new RegExp(`((?:${otp})[^\\d\\n]{0,24})(\\d{4,8})(?!\\d)`, "giu"), hide("otp", "[OTP]"))
    .replace(new RegExp(`()(?<!\\d)(\\d{4,8})([^\\d\\n]{0,16}(?:${otp}))`, "giu"), hide("otp", "[OTP]"))
    .replace(new RegExp(`((?:${password})\\s*(?:is|hai|:|=|है|ആണ്)\\s*)(\\S+)`, "giu"), hide("password", "[PASSWORD]"))
    .replace(/()(?<!\d)([2-9]\d{3}[ -]?\d{4}[ -]?\d{4})(?!\d)/g, hide("aadhaar", "[AADHAAR]"));
  return { text: masked, hidden: [...hidden] };
}

export type Lang = "en" | "hi" | "ta" | "te" | "kn" | "ml" | "bn" | "mr" | "gu" | "pa" | "or";

/** The eleven answer languages. "beta" stays until someone who reads the language has checked it. */
export const languages: { code: Lang; ownName: string; review: "checked" | "beta" }[] = [
  { code: "en", ownName: "English", review: "checked" },
  { code: "hi", ownName: "हिन्दी", review: "beta" },
  { code: "ta", ownName: "தமிழ்", review: "beta" },
  { code: "te", ownName: "తెలుగు", review: "beta" },
  { code: "kn", ownName: "ಕನ್ನಡ", review: "beta" },
  { code: "ml", ownName: "മലയാളം", review: "beta" },
  { code: "bn", ownName: "বাংলা", review: "beta" },
  { code: "mr", ownName: "मराठी", review: "beta" },
  { code: "gu", ownName: "ગુજરાતી", review: "beta" },
  { code: "or", ownName: "ଓଡ଼ିଆ", review: "beta" },
  { code: "pa", ownName: "ਪੰਜਾਬੀ", review: "beta" },
];

/** Holds only a language code. It lets the server send the page in the right language. */
export const languageCookie = "marga.lang";

export function isLang(value: unknown): value is Lang {
  return languages.some((language) => language.code === value);
}

import { cookies, headers } from "next/headers";
import { isLang, languageCookie, type Lang } from "./languages";

/**
 * Runs on the server, so the page arrives in the reader's language and never flashes in English first.
 * It uses the language they chose before, then the first language of their phone that Marga has, then English.
 */
export async function pickLanguage(): Promise<Lang> {
  const chosen = (await cookies()).get(languageCookie)?.value;
  if (isLang(chosen)) return chosen;
  const phone = (await headers()).get("accept-language") ?? "";
  const codes = phone.split(",").map((entry) => entry.trim().split(/[-;]/)[0].toLowerCase());
  return codes.find(isLang) ?? "en";
}

import en from "./en.json";
import type { Lang } from "./languages";

/** One language file. The fields are the LanguageFile record of our shared schema. */
export type LanguageFile = {
  lang: Lang;
  ownName: string;
  review: "checked" | "beta";
  texts: Record<string, string>;
  audio: Record<string, string>;
};

/** English is the master, so a key that is missing there is a build error. */
export type TextKey = keyof typeof en.texts;

const english = en as LanguageFile;

const fetchers: Record<Exclude<Lang, "en">, () => Promise<unknown>> = {
  hi: () => import("./hi.json"),
  ta: () => import("./ta.json"),
  te: () => import("./te.json"),
  kn: () => import("./kn.json"),
  ml: () => import("./ml.json"),
  bn: () => import("./bn.json"),
  mr: () => import("./mr.json"),
  gu: () => import("./gu.json"),
  or: async () => {
    const { default: texts } = await import("../../language-demo/lib/language/supplement/or.json");
    return { default: { lang: "or", ownName: "ଓଡ଼ିଆ", review: "beta", audio: {}, texts: {
      ...texts,
      "label.type_question": "ଆପଣଙ୍କ ପ୍ରଶ୍ନ ଲେଖନ୍ତୁ",
      "page.ask_title": "ମାର୍ଗକୁ ପଚାରନ୍ତୁ",
      "button.send_question": "ପ୍ରଶ୍ନ ପଠାନ୍ତୁ",
      "button.upload": "ଅପଲୋଡ୍ କରନ୍ତୁ",
      "button.speak": "ଏବେ କୁହନ୍ତୁ",
      "button.read_aloud": "ପଢ଼ି ଶୁଣାନ୍ତୁ",
      "page.never_ask": "ମାର୍ଗ କେବେବି ଆପଣଙ୍କ ଓଟିପି କିମ୍ବା ପାସୱାର୍ଡ ମାଗେ ନାହିଁ।",
      "date.months": "ଜାନୁଆରୀ|ଫେବୃଆରୀ|ମାର୍ଚ୍ଚ|ଏପ୍ରିଲ୍|ମେ|ଜୁନ୍|ଜୁଲାଇ|ଅଗଷ୍ଟ|ସେପ୍ଟେମ୍ବର|ଅକ୍ଟୋବର|ନଭେମ୍ବର|ଡିସେମ୍ବର",
      "date.weekdays": "ରବିବାର|ସୋମବାର|ମଙ୍ଗଳବାର|ବୁଧବାର|ଗୁରୁବାର|ଶୁକ୍ରବାର|ଶନିବାର",
      "reminder.subject": "ମାର୍ଗ ସ୍ମାରକ: {paper}, ଶେଷ ସୁରକ୍ଷିତ ଦିନ {date}",
      "reminder.body": "{paper} ପାଇବାର ଶେଷ ସୁରକ୍ଷିତ ଦିନ {date}। ସରକାରୀ ପୃଷ୍ଠା: {link}\nସ୍ମାରକ ବନ୍ଦ କରିବାକୁ: {stop_link}\nମାର୍ଗ ଓଟିପି, ପାସୱାର୍ଡ କିମ୍ବା ଟଙ୍କା ମାଗେ ନାହିଁ।",
    } } };
  },
  pa: () => import("./pa.json"),
};

// Share the import between hover, selection and all the lines of an answer. A failed import can be retried.
const files = new Map<Lang, Promise<LanguageFile>>([["en", Promise.resolve(english)]]);

export function fetchLanguage(lang: Lang): Promise<LanguageFile> {
  if (lang === "en") return files.get("en")!;
  const cached = files.get(lang);
  if (cached) return cached;
  const file = fetchers[lang]()
    .then((loaded) => (loaded as { default: LanguageFile }).default)
    .catch((error) => {
      files.delete(lang);
      throw error;
    });
  files.set(lang, file);
  return file;
}

/** One text with its placeholders filled in. A missing text falls back to English, never to a blank. */
export function textFrom(file: LanguageFile, key: TextKey, values: Record<string, string> = {}): string {
  const text = file.texts[key] ?? english.texts[key];
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
}

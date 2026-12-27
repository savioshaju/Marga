import type { Lang } from "@/components/words/languages";

export type Listening = {
  /** The words that were heard. Empty when nothing was said. */
  words: Promise<string>;
  /** Stop listening and keep the words so far. */
  stop: () => void;
  /** Stop listening and throw the words away. */
  cancel: () => void;
};

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: Heard) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
};

/**
 * Listens with the browser's own speech, which needs no key.
 * It fails with "voice_not_supported", or with the browser's reason, such as "not-allowed".
 */
export function listen(lang: Lang, onWords: (words: string) => void = () => {}): Listening {
  const found = window as unknown as Record<string, (new () => Recognition) | undefined>;
  const Browser = found.SpeechRecognition ?? found.webkitSpeechRecognition;
  if (!Browser) return { words: Promise.reject(new Error("voice_not_supported")), stop() {}, cancel() {} };

  const recognition = new Browser();
  recognition.lang = lang === "pa" ? "pa-Guru-IN" : `${lang}-IN`;
  recognition.continuous = false;
  recognition.interimResults = true;

  let heard = "";
  let cancelled = false;
  const words = new Promise<string>((done, fail) => {
    recognition.onresult = ({ results }) => {
      heard = Array.from(results, (result) => result[0].transcript).join(" ").trim();
      onWords(heard);
    };
    recognition.onerror = ({ error }) => {
      if (error !== "no-speech" && error !== "aborted") fail(new Error(error));
    };
    recognition.onend = () => done(cancelled ? "" : heard);
  });
  recognition.start();
  return {
    words,
    stop: () => recognition.stop(),
    cancel: () => {
      cancelled = true;
      recognition.abort();
    },
  };
}

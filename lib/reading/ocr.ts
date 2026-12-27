import type { Worker } from "tesseract.js";

/**
 * The text readers for the whole visit. English alone is small and reads a page about three times as fast,
 * so it goes first. Hindi and Malayalam are used only for a page it cannot make out. Numbers, which are
 * what gets covered, are read either way.
 */
const QUICK = "eng";
const WIDE = "eng+hin+mal";
/** Below this the English reader has not understood the page: Hindi and Malayalam pages score under half. */
const SURE = 70;

const readers = new Map<string, Promise<Worker>>();
let idle: ReturnType<typeof setTimeout> | undefined;

/** How long the readers stay ready after their last page. */
const KEEP_MS = 120_000;

/** A download can stall for good. After this long the reader is given up, so the next try starts afresh. */
const LOAD_MS = 60_000;

function ocrWorker(langs: string): Promise<Worker> {
  let worker = readers.get(langs);
  if (!worker) {
    const loading = import("tesseract.js").then(({ createWorker }) => createWorker(langs));
    worker = new Promise<Worker>((done, fail) => {
      const late = setTimeout(() => fail(new Error("The text reader did not load")), LOAD_MS);
      (late as { unref?: () => void }).unref?.();
      loading.then(done, fail).finally(() => clearTimeout(late));
    }).catch((error) => {
      readers.delete(langs);
      void loading.then((one) => one.terminate(), () => {});
      throw error;
    });
    readers.set(langs, worker);
  }
  return worker;
}

function restLater() {
  clearTimeout(idle);
  idle = setTimeout(() => {
    const running = [...readers.values()];
    readers.clear();
    for (const reader of running) void reader.then((one) => one.terminate(), () => {});
  }, KEEP_MS);
  // In a test run the waiting timer must not hold the process open.
  (idle as { unref?: () => void }).unref?.();
}

/** Starts the readers early, while the person is still choosing a file: the quick one first. */
export function warmOcr(): void {
  ocrWorker(QUICK)
    .then(() => ocrWorker(WIDE))
    .then(restLater, () => {});
}

/** The words of a picture with where each one stands on it, which is what covering a number needs. */
export async function readPicture(picture: Parameters<Worker["recognize"]>[0]) {
  clearTimeout(idle);
  const read = async (langs: string) =>
    (await (await ocrWorker(langs)).recognize(picture, {}, { text: true, blocks: true })).data;
  try {
    let data = await read(QUICK);
    // Should the other languages not load, what English saw still serves.
    if ((data.confidence ?? 0) < SURE) data = await read(WIDE).catch(() => data);
    const words = (data.blocks ?? []).flatMap((block) =>
      block.paragraphs.flatMap((paragraph) => paragraph.lines.flatMap((line) => line.words)),
    );
    return { text: data.text ?? "", confidence: data.confidence ?? 0, words };
  } finally {
    restLater();
  }
}

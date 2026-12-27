import type { Worker } from "tesseract.js";

/**
 * One text reader for the whole visit. Starting it loads three languages, which takes several seconds,
 * so it is kept running between pages instead of being started again for each one.
 */
let worker: Promise<Worker> | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;

/** How long the reader stays ready after its last page. */
const KEEP_MS = 120_000;

function ocrWorker(): Promise<Worker> {
  worker ??= import("tesseract.js")
    .then(({ createWorker }) => createWorker("eng+hin+mal"))
    .catch((error) => {
      worker = null;
      throw error;
    });
  return worker;
}

function restLater() {
  clearTimeout(idle);
  idle = setTimeout(() => {
    const running = worker;
    worker = null;
    void running?.then((one) => one.terminate());
  }, KEEP_MS);
  // In a test run the waiting timer must not hold the process open.
  (idle as { unref?: () => void }).unref?.();
}

/** Starts the reader early, while the person is still choosing a file. */
export function warmOcr(): void {
  ocrWorker().then(restLater, () => {});
}

/** The words of a picture with where each one stands on it, which is what covering a number needs. */
export async function readPicture(picture: Parameters<Worker["recognize"]>[0]) {
  const reader = await ocrWorker();
  clearTimeout(idle);
  try {
    const { data } = await reader.recognize(picture, {}, { text: true, blocks: true });
    const words = (data.blocks ?? []).flatMap((block) =>
      block.paragraphs.flatMap((paragraph) => paragraph.lines.flatMap((line) => line.words)),
    );
    return { text: data.text ?? "", confidence: data.confidence ?? 0, words };
  } finally {
    restLater();
  }
}

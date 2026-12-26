import { PDFDocument } from "pdf-lib";
import { askAi } from "@/lib/ai";
import { AiError } from "@/lib/ai/types";
import { parseReadingFromText } from "./parser";
import { renderPdfPagesToImages } from "./pdf-browser";
import type { Reading } from "./types";

export * from "./types";
export { parseReadingFromText, parseIndianDate } from "./parser";

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB upload cap before shrinking

export interface ReadDocumentOptions {
  visitorId?: string;
  useAiFallback?: boolean;
  ocrRunner?: (file: File) => Promise<{ text: string; confidence: number }>;
  pdfPageRenderer?: (file: File) => Promise<File[]>;
}

async function runTesseractOcr(
  file: File
): Promise<{ text: string; confidence: number }> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng+hin+mal");
  try {
    const buffer = await file.arrayBuffer();
    const {
      data: { text, confidence },
    } = await worker.recognize(Buffer.from(buffer));
    return { text, confidence };
  } finally {
    await worker.terminate();
  }
}

async function fileToBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * S4: Reads a PDF, JPG, or PNG on the phone first with Tesseract,
 * falling back to AI (Gemma -> Flash-Lite -> Groq) only if unclear.
 */
export async function readDocument(
  file: File,
  options: ReadDocumentOptions = {}
): Promise<Reading> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new AiError("file_type", "Only PDF, JPG, or PNG files are allowed");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new AiError("file_too_big", "File exceeds maximum upload size");
  }

  let pages = 1;

  // Handle PDF: detect plain-text test PDFs, count real PDF pages, or render scanned pages
  if (file.type === "application/pdf") {
    const rawText = await file.text();
    const looksLikePlainText = !rawText.startsWith("%PDF-");
    if (looksLikePlainText && rawText.trim().length > 10) {
      return parseReadingFromText(rawText, "phone", 1, true);
    }

    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      pages = Math.max(1, pdfDoc.getPageCount());
    } catch {
      pages = 1;
    }

    const pageRenderer =
      options.pdfPageRenderer ??
      (typeof document !== "undefined"
        ? (f: File) => renderPdfPagesToImages(f, 3)
        : undefined);

    if (pageRenderer) {
      const renderedPages = await pageRenderer(file);
      if (renderedPages.length > 0) {
        const firstReading = await readDocument(renderedPages[0], {
          ...options,
          pdfPageRenderer: undefined,
        });
        return { ...firstReading, pages };
      }
    }

    return parseReadingFromText("", "phone", pages, false);
  }

  const ocr = options.ocrRunner ?? runTesseractOcr;
  let ocrResult = { text: "", confidence: 0 };
  try {
    ocrResult = await ocr(file);
  } catch {
    ocrResult = { text: "", confidence: 0 };
  }

  const isReadable =
    ocrResult.confidence >= 45 && ocrResult.text.trim().length >= 15;
  const phoneReading = parseReadingFromText(
    ocrResult.text,
    "phone",
    pages,
    isReadable
  );

  // If Tesseract got a readable document with key details, return without calling AI
  const hasHighSure = phoneReading.details.some((d) => d.value !== null);
  if (phoneReading.readable && hasHighSure) {
    return phoneReading;
  }

  // Otherwise, if AI fallback is enabled and it's an image under 3 MB, ask AI
  if (
    options.useAiFallback !== false &&
    file.type.startsWith("image/") &&
    file.size <= 3 * 1024 * 1024
  ) {
    try {
      const b64 = await fileToBase64(file);
      const aiRes = await askAi({
        job: "read",
        lang: null,
        text: null,
        options: [],
        rules: [],
        image: b64,
        visitorId: options.visitorId ?? "anonymous",
      });
      if (aiRes.reading) {
        return aiRes.reading;
      }
    } catch {
      // Fall back to phone reading if AI is off or rate-limited
    }
  }

  return phoneReading;
}

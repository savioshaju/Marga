import { PDFDocument } from "pdf-lib";
import { askAi } from "@/lib/ai";
import { AiError } from "@/lib/ai/types";
import { hidePrivate } from "@/lib/privacy";
import { maskSensitiveImage } from "./mask-image";
import { readPicture } from "./ocr";
import { parseReadingFromText } from "./parser";
import { extractPdfPages } from "./pdf-browser";
import type { FormCheck } from "@/lib/checks/types";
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
  /** True after the person said the first reading was wrong: read an enlarged picture, and ask the AI as well. */
  deep?: boolean;
  /** Set true only when the caller already masked the image via maskSensitiveImage. */
  alreadyMasked?: boolean;
  ocrRunner?: (file: File) => Promise<{ text: string; confidence: number }>;
  pdfPageRenderer?: (file: File) => Promise<File[]>;
  /** Integration point for Pranav's checkForm(reading). */
  checkForm?: (reading: Reading) => Promise<FormCheck> | FormCheck;
}

async function runTesseractOcr(
  file: File
): Promise<{ text: string; confidence: number }> {
  const { text, confidence } = await readPicture(Buffer.from(await file.arrayBuffer()));
  return { text, confidence };
}

async function fileToDataUrl(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const mime = file.type || "image/jpeg";
  return `data:${mime};base64,${btoa(binary)}`;
}

/** The same picture larger, grey and with more contrast, so that small or faint letters are read better. */
async function enlarge(file: File): Promise<File> {
  if (typeof document === "undefined") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(2, 3200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "grayscale(1) contrast(1.4)";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.95));
  return blob ? new File([blob], file.name, { type: "image/jpeg" }) : file;
}

/** How many details a reading found. */
const found = (reading: Reading) => reading.details.filter((detail) => detail.value !== null).length;

async function runOptionalCheckForm(
  reading: Reading,
  options: ReadDocumentOptions
): Promise<Reading> {
  if (options.checkForm) {
    await options.checkForm(reading);
  }
  return reading;
}

/**
 * S4: Reads a PDF, JPG, or PNG.
 * - PDFs: prefers native PDF.js getTextContent() first, falling back to OCR only for scanned pages.
 * - Images: runs Tesseract OCR first; any AI fallback masks sensitive regions before sending.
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

  if (file.type === "application/pdf") {
    const rawText = await file.text();
    const looksLikePlainText = !rawText.startsWith("%PDF-");
    if (looksLikePlainText && rawText.trim().length > 10) {
      return runOptionalCheckForm(
        parseReadingFromText(rawText, "phone", 1, true),
        options
      );
    }

    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      pages = Math.max(1, pdfDoc.getPageCount());
    } catch {
      pages = 1;
    }

    // Browser path: extract native text per page and OCR only scanned pages
    if (typeof document !== "undefined" && !options.pdfPageRenderer) {
      const extracted = await extractPdfPages(file, 5);
      const pageChunks: string[] = [];

      for (const p of extracted.pages) {
        if (p.method === "pdf_text") {
          pageChunks.push(`[Page ${p.pageNumber}]\n${hidePrivate(p.text).text}`);
        } else if (p.imageFile) {
          const ocr = await (options.ocrRunner ?? runTesseractOcr)(p.imageFile);
          pageChunks.push(
            `[Page ${p.pageNumber}]\n${hidePrivate(ocr.text).text}`
          );
        }
      }

      const combined = pageChunks.join("\n\n").trim();
      const reading = parseReadingFromText(
        combined,
        "phone",
        extracted.totalPages || pages,
        combined.length >= 15
      );
      return runOptionalCheckForm(reading, options);
    }

    if (options.pdfPageRenderer) {
      const renderedPages = await options.pdfPageRenderer(file);
      if (renderedPages.length > 0) {
        const chunks: string[] = [];
        for (let i = 0; i < renderedPages.length; i++) {
          const pageReading = await readDocument(renderedPages[i], {
            ...options,
            pdfPageRenderer: undefined,
            checkForm: undefined,
          });
          if (pageReading.text) {
            chunks.push(`[Page ${i + 1}]\n${pageReading.text}`);
          }
        }
        const combined = chunks.join("\n\n").trim();
        return runOptionalCheckForm(
          parseReadingFromText(combined, "phone", pages, combined.length >= 15),
          options
        );
      }
    }

    return runOptionalCheckForm(
      parseReadingFromText("", "phone", pages, false),
      options
    );
  }

  const ocr = options.ocrRunner ?? runTesseractOcr;
  let ocrResult = { text: "", confidence: 0 };
  try {
    ocrResult = await ocr(options.deep ? await enlarge(file) : file);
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

  const hasHighSure = phoneReading.details.some((d) => d.value !== null);
  if (phoneReading.readable && hasHighSure && !options.deep) {
    return runOptionalCheckForm(phoneReading, options);
  }

  // Only call external AI in the browser when the image is masked.
  // Never send unmasked image bytes from Node or without masking.
  if (
    options.useAiFallback !== false &&
    typeof document !== "undefined" &&
    file.type.startsWith("image/") &&
    file.size <= 3 * 1024 * 1024
  ) {
    try {
      const dataUrl = await fileToDataUrl(file);
      let imageToSend = dataUrl;
      let ocrTextForAi = ocrResult.text;

      if (!options.alreadyMasked) {
        const maskedImg = await maskSensitiveImage(dataUrl);
        imageToSend = maskedImg.maskedDataUrl;
        ocrTextForAi = maskedImg.ocrText;
      }

      const aiRes = await askAi({
        job: "read",
        lang: null,
        text: hidePrivate(ocrTextForAi).text,
        options: [],
        rules: [],
        image: imageToSend,
        visitorId: options.visitorId ?? "anonymous",
      });
      if (aiRes.reading && (!options.deep || found(aiRes.reading) >= found(phoneReading))) {
        return runOptionalCheckForm(aiRes.reading, options);
      }
    } catch {
      // Fall back to phone reading if AI is off or rate-limited
    }
  }

  return runOptionalCheckForm(phoneReading, options);
}

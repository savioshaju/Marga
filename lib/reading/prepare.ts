import { hidePrivate } from "@/lib/privacy";
import { extractPdfPages, renderPdfPagesToImages } from "./pdf-browser";

export interface PreparedPage {
  dataUrl: string;
  width: number;
  height: number;
  kb: number;
}

export interface PreparedDocumentPage {
  pageNumber: number;
  method: "pdf_text" | "ocr";
  text?: string;
  maskedItems?: string[];
  image?: PreparedPage;
}

export interface PreparedDocumentResult {
  totalPages: number;
  pages: PreparedDocumentPage[];
}

const MAX_DIMENSION = 1600;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

async function compressImageToDataUrl(
  blob: Blob,
  maxDim = MAX_DIMENSION
): Promise<PreparedPage> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const outBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82)
  );
  if (!outBlob) throw new Error("Could not compress image");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read compressed image"));
    reader.readAsDataURL(outBlob);
  });

  return {
    dataUrl,
    width,
    height,
    kb: Math.ceil(outBlob.size / 1024),
  };
}

function validateUploadFile(file: File): { isPdf: boolean; isImage: boolean } {
  if (file.size === 0) {
    throw new Error("The selected file is empty or corrupted.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File is too large. Please upload a file under 10 MB.");
  }
  const isPdf = file.type === "application/pdf";
  const isImage =
    file.type === "image/jpeg" ||
    file.type === "image/jpg" ||
    file.type === "image/png" ||
    file.type === "image/webp";
  if (!isPdf && !isImage) {
    throw new Error("Unsupported file type. Please upload a JPG, PNG, or PDF.");
  }
  return { isPdf, isImage };
}

/**
 * Prepares an image or PDF (native text extraction first via getTextContent(),
 * OCR image rendering only for scanned pages) and masks private numbers in native text.
 */
export async function prepareDocumentContent(
  file: File,
  maxPages = 5
): Promise<PreparedDocumentResult> {
  const { isPdf } = validateUploadFile(file);

  if (isPdf) {
    const extracted = await extractPdfPages(file, maxPages);
    if (extracted.pages.length === 0) {
      throw new Error("Could not read or render any pages from this PDF.");
    }

    const pages: PreparedDocumentPage[] = [];
    for (const p of extracted.pages) {
      if (p.method === "pdf_text") {
        const masked = hidePrivate(p.text);
        pages.push({
          pageNumber: p.pageNumber,
          method: "pdf_text",
          text: masked.text,
          maskedItems: masked.hidden,
        });
      } else if (p.imageFile) {
        pages.push({
          pageNumber: p.pageNumber,
          method: "ocr",
          image: await compressImageToDataUrl(p.imageFile),
        });
      }
    }

    return { totalPages: extracted.totalPages, pages };
  }

  return {
    totalPages: 1,
    pages: [
      {
        pageNumber: 1,
        method: "ocr",
        image: await compressImageToDataUrl(file),
      },
    ],
  };
}

/**
 * Legacy helper returning prepared raster pages for callers expecting PreparedPage[].
 */
export async function prepareDocumentPages(
  file: File,
  maxPages = 3
): Promise<PreparedPage[]> {
  const { isPdf } = validateUploadFile(file);

  if (isPdf) {
    const pageFiles = await renderPdfPagesToImages(file, maxPages);
    if (pageFiles.length === 0) {
      throw new Error("Could not render any pages from this PDF.");
    }
    const prepared: PreparedPage[] = [];
    for (const pageFile of pageFiles) {
      prepared.push(await compressImageToDataUrl(pageFile));
    }
    return prepared;
  }

  return [await compressImageToDataUrl(file)];
}

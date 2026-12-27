export interface ExtractedPdfPage {
  pageNumber: number;
  method: "pdf_text" | "ocr";
  text: string;
  imageFile?: File;
}

const MIN_NATIVE_TEXT_CHARS = 25;

/**
 * Browser-only PDF page extractor using pdfjs-dist (/pdfjs/pdf.min.mjs).
 * Uses page.getTextContent() first; only rasterizes pages whose native text layer
 * is missing or too short (scanned/mixed PDFs).
 */
export async function extractPdfPages(
  file: File,
  maxPages = 10
): Promise<{ totalPages: number; pages: ExtractedPdfPage[] }> {
  if (typeof document === "undefined") {
    return { totalPages: 0, pages: [] };
  }

  const pdfJsUrl = "/pdfjs/pdf.min.mjs";
  const pdfjs = (await import(
    /* webpackIgnore: true */ pdfJsUrl
  )) as typeof import("pdfjs-dist");

  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const totalPages = doc.numPages;
  const count = Math.min(totalPages, maxPages);
  const pages: ExtractedPdfPage[] = [];

  for (let i = 1; i <= count; i++) {
    const page = await doc.getPage(i);
    let nativeText = "";

    try {
      const content = await page.getTextContent();
      nativeText = (content.items as Array<{ str?: string }>)
        .map((item) => item.str ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
    } catch {
      nativeText = "";
    }

    if (nativeText.length >= MIN_NATIVE_TEXT_CHARS) {
      pages.push({
        pageNumber: i,
        method: "pdf_text",
        text: nativeText,
      });
      continue;
    }

    // Scanned / image-only page: render to JPEG for OCR
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));

    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
    );
    if (blob) {
      pages.push({
        pageNumber: i,
        method: "ocr",
        text: nativeText,
        imageFile: new File([blob], `page-${i}.jpg`, { type: "image/jpeg" }),
      });
    }
  }

  return { totalPages, pages };
}

/**
 * Renders PDF pages as JPEG Files (used by file shrinker when a PDF exceeds 100 KB/page).
 */
export async function renderPdfPagesToImages(
  file: File,
  maxPages = 10
): Promise<File[]> {
  if (typeof document === "undefined") {
    return [];
  }

  const pdfJsUrl = "/pdfjs/pdf.min.mjs";
  const pdfjs = (await import(
    /* webpackIgnore: true */ pdfJsUrl
  )) as typeof import("pdfjs-dist");

  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const count = Math.min(doc.numPages, maxPages);
  const pages: File[] = [];

  for (let i = 1; i <= count; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));

    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
    );
    if (blob) {
      pages.push(new File([blob], `page-${i}.jpg`, { type: "image/jpeg" }));
    }
  }

  return pages;
}

/**
 * Browser-only PDF page renderer using pdfjs-dist.
 * Loaded from /pdfjs/pdf.min.mjs to avoid Next.js webpack ESM bundling issues.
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

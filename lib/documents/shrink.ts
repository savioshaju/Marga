import { PDFDocument } from "pdf-lib";
import { renderPdfPagesToImages } from "@/lib/reading/pdf-browser";
import type { ShrunkFile } from "./types";

export interface ShrinkRule {
  limitRule: string;
  maxKbPerPage: number;
  maxPages: number;
}

export const KERALA_EDISTRICT_LIMIT: ShrinkRule = {
  limitRule: "income-upload-limit@1",
  maxKbPerPage: 100,
  maxPages: 10,
};

export interface ShrinkOptions {
  /** Optional page-image compressor for oversized PDFs (returns <= maxKbPerPage JPEG bytes per page). */
  pdfPageImages?: (file: File, maxPages: number) => Promise<Blob[]>;
}

/**
 * S9: Shrinks an image (via browser canvas) or PDF (via pdf-lib page cap + compression)
 * to fit within 100 KB/page and 10 pages/file.
 */
export async function shrinkFile(
  file: File,
  rule: ShrinkRule = KERALA_EDISTRICT_LIMIT,
  options: ShrinkOptions = {}
): Promise<{ result: ShrunkFile; blob: Blob }> {
  if (file.type === "application/pdf") {
    const bytes = await file.arrayBuffer();
    const srcDoc = await PDFDocument.load(bytes);
    const totalPages = srcDoc.getPageCount();
    const keptPages = Math.min(totalPages, rule.maxPages);

    const outDoc = await PDFDocument.create();
    const indices = Array.from({ length: keptPages }, (_, i) => i);
    const copied = await outDoc.copyPages(srcDoc, indices);
    copied.forEach((p) => outDoc.addPage(p));

    let outBytes = await outDoc.save({ useObjectStreams: true });
    let blob = new Blob([new Uint8Array(outBytes)], { type: "application/pdf" });
    let kbTotal = Math.ceil(blob.size / 1024);
    let kbPerPage = Array.from({ length: keptPages }, () =>
      Math.ceil(kbTotal / Math.max(1, keptPages))
    );

    // If any page still exceeds maxKbPerPage, rasterize & rebuild from compressed JPEGs
    const pageImagesFn =
      options.pdfPageImages ??
      (typeof document !== "undefined"
        ? (f: File, maxP: number) => renderPdfPagesToImages(f, maxP)
        : undefined);

    if (
      kbPerPage.some((kb) => kb > rule.maxKbPerPage) &&
      pageImagesFn
    ) {
      const pageBlobs = await pageImagesFn(file, keptPages);
      if (pageBlobs.length > 0) {
        const rebuilt = await PDFDocument.create();
        const rebuiltKbs: number[] = [];
        for (const pBlob of pageBlobs.slice(0, keptPages)) {
          const shrunkImg = await shrinkFile(
            new File([pBlob], "page.jpg", { type: pBlob.type || "image/jpeg" }),
            rule
          );
          const jpgBytes = new Uint8Array(await shrunkImg.blob.arrayBuffer());
          const img = await rebuilt.embedJpg(jpgBytes);
          const page = rebuilt.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
          rebuiltKbs.push(shrunkImg.result.kbPerPage[0] ?? Math.ceil(jpgBytes.length / 1024));
        }
        outBytes = await rebuilt.save({ useObjectStreams: true });
        blob = new Blob([new Uint8Array(outBytes)], { type: "application/pdf" });
        kbPerPage = rebuiltKbs;
      }
    }

    const fits =
      keptPages <= rule.maxPages &&
      kbPerPage.every((kb) => kb <= rule.maxKbPerPage);

    return {
      result: {
        pages: keptPages,
        kbPerPage,
        limitRule: rule.limitRule,
        fits,
      },
      blob,
    };
  }

  // Image shrinking in browser via Canvas
  if (typeof document !== "undefined" && file.type.startsWith("image/")) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    let quality = 0.82;
    let blob: Blob = await new Promise((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
        "image/jpeg",
        quality
      )
    );

    while (blob.size > rule.maxKbPerPage * 1024 && quality > 0.25) {
      quality -= 0.12;
      blob = await new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
          "image/jpeg",
          quality
        )
      );
    }

    const kb = Math.ceil(blob.size / 1024);
    return {
      result: {
        pages: 1,
        kbPerPage: [kb],
        limitRule: rule.limitRule,
        fits: kb <= rule.maxKbPerPage,
      },
      blob,
    };
  }

  // Fallback for Node tests
  const kb = Math.ceil(file.size / 1024);
  return {
    result: {
      pages: 1,
      kbPerPage: [kb],
      limitRule: rule.limitRule,
      fits: kb <= rule.maxKbPerPage,
    },
    blob: file,
  };
}

import { renderPdfPagesToImages } from "./pdf-browser";

export interface PreparedPage {
  dataUrl: string;
  width: number;
  height: number;
  kb: number;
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

/**
 * Step 1: Validates file type/size, converts PDF pages via pdfjs-dist,
 * and resizes/compresses pages on an offscreen canvas.
 */
export async function prepareDocumentPages(
  file: File,
  maxPages = 3
): Promise<PreparedPage[]> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File is too large. Please upload a file under 10 MB.");
  }

  const isPdf = file.type === "application/pdf";
  const isImage = file.type.startsWith("image/");
  if (!isPdf && !isImage) {
    throw new Error("Unsupported file type. Please upload a JPG, PNG, or PDF.");
  }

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

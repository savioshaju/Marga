export interface MaskedImageResult {
  maskedDataUrl: string;
  ocrText: string;
  confidence: number;
  isBlurry: boolean;
  maskedItems: string[];
}

interface OcrWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/**
 * Detects square high-contrast QR-like regions on an Aadhaar/document canvas
 * by scanning a coarse grid for dense dark-and-light alternating square blocks.
 */
function findQrLikeBoxes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): Array<{ x: number; y: number; w: number; h: number }> {
  const boxes: Array<{ x: number; y: number; w: number; h: number }> = [];
  if (width < 120 || height < 120) return boxes;

  const img = ctx.getImageData(0, 0, width, height).data;
  const cell = Math.max(24, Math.round(Math.min(width, height) / 16));
  const step = Math.max(12, Math.round(cell / 2));

  for (let y = 0; y <= height - cell; y += step) {
    for (let x = 0; x <= width - cell; x += step) {
      let dark = 0;
      let transitions = 0;
      let prevDark = false;
      let samples = 0;

      for (let py = y; py < y + cell; py += 3) {
        for (let px = x; px < x + cell; px += 3) {
          const idx = (py * width + px) * 4;
          const lum = 0.299 * img[idx] + 0.587 * img[idx + 1] + 0.114 * img[idx + 2];
          const isDark = lum < 110;
          if (isDark) dark++;
          if (samples > 0 && isDark !== prevDark) transitions++;
          prevDark = isDark;
          samples++;
        }
      }

      const darkRatio = dark / Math.max(1, samples);
      const transRatio = transitions / Math.max(1, samples);
      // QR codes have balanced black/white pixels (~25-65%) and very high transition density
      if (darkRatio > 0.25 && darkRatio < 0.68 && transRatio > 0.28) {
        boxes.push({ x, y, w: cell, h: cell });
      }
    }
  }

  return boxes;
}

/**
 * Estimates image sharpness via Laplacian variance on a downsampled grayscale grid.
 * Low variance (< ~45) indicates a blurry / out-of-focus scan.
 */
function computeSharpnessVariance(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): number {
  const step = Math.max(1, Math.floor(Math.max(width, height) / 300));
  const data = ctx.getImageData(0, 0, width, height).data;
  const cols = Math.floor(width / step);
  const rows = Math.floor(height / step);
  if (cols < 3 || rows < 3) return 0;

  const gray = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = (r * step * width + c * step) * 4;
      gray[r * cols + c] =
        0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    }
  }

  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const i = r * cols + c;
      const lap =
        gray[i - cols] +
        gray[i + cols] +
        gray[i - 1] +
        gray[i + 1] -
        4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }

  if (n === 0) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/**
 * Fast first-step check: returns true if the image is too blurry (low edge sharpness)
 * before running Tesseract OCR or sending anything to AI.
 */
export async function isImageBlurry(dataUrl: string): Promise<boolean> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load image"));
    el.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.drawImage(img, 0, 0);

  return computeSharpnessVariance(ctx, canvas.width, canvas.height) < 45;
}

/**
 * Runs Tesseract.js in the browser and paints solid black boxes over:
 * - First 8 digits of Aadhaar numbers (with or without spaces)
 * - OTP numbers near OTP/verification keywords
 * - Dense QR-code-like square regions
 */
export async function maskSensitiveImage(
  dataUrl: string
): Promise<MaskedImageResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load prepared image"));
    el.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  ctx.drawImage(img, 0, 0);

  const sharpness = computeSharpnessVariance(ctx, canvas.width, canvas.height);

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng+hin+mal");
  let ocrText = "";
  let confidence = 0;
  let words: OcrWord[] = [];

  try {
    const res = await worker.recognize(dataUrl);
    ocrText = res.data.text ?? "";
    confidence = res.data.confidence ?? 0;
    const rawWords = (res.data as unknown as { words?: OcrWord[] }).words;
    if (Array.isArray(rawWords)) {
      words = rawWords;
    }
  } finally {
    await worker.terminate();
  }

  const maskedItems = new Set<string>();
  ctx.fillStyle = "#000000";

  // 1. Mask first 8 digits of Aadhaar (either 12-digit contiguous or 4+4+4 grouped)
  for (let i = 0; i < words.length; i++) {
    const clean = words[i].text.replace(/[^\d]/g, "");

    // Single 12-digit token: mask left 2/3 (first 8 digits)
    if (clean.length === 12) {
      const { x0, y0, x1, y1 } = words[i].bbox;
      const w = (x1 - x0) * (8 / 12);
      ctx.fillRect(x0 - 2, y0 - 2, w + 4, y1 - y0 + 4);
      maskedItems.add("aadhaar");
      continue;
    }

    // Grouped 4 + 4 + 4 tokens: mask first two groups (8 digits)
    if (
      clean.length === 4 &&
      i + 2 < words.length &&
      words[i + 1].text.replace(/[^\d]/g, "").length === 4 &&
      words[i + 2].text.replace(/[^\d]/g, "").length === 4
    ) {
      for (const b of [words[i].bbox, words[i + 1].bbox]) {
        ctx.fillRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
      }
      maskedItems.add("aadhaar");
      i += 2;
      continue;
    }

    // 2. Mask OTPs (4-8 digits adjacent to OTP / PIN / verification keywords)
    const lower = words[i].text.toLowerCase();
    if (/^(otp|pin|code|passcode|verification)$/.test(lower)) {
      for (const offset of [-1, 1, 2]) {
        const target = words[i + offset];
        if (!target) continue;
        const digits = target.text.replace(/[^\d]/g, "");
        if (digits.length >= 4 && digits.length <= 8) {
          const b = target.bbox;
          ctx.fillRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
          maskedItems.add("otp");
        }
      }
    }
  }

  // 3. Cover Aadhaar QR-like square regions if Aadhaar or QR text is detected
  if (
    maskedItems.has("aadhaar") ||
    /aadhaar|uidai|unique\s+identification/i.test(ocrText)
  ) {
    const qrBoxes = findQrLikeBoxes(ctx, canvas.width, canvas.height);
    if (qrBoxes.length > 0) {
      for (const box of qrBoxes) {
        ctx.fillRect(box.x, box.y, box.w, box.h);
      }
      maskedItems.add("qr_code");
    }
  }

  const isBlurry =
    sharpness < 45 ||
    (confidence < 45 && ocrText.trim().length < 20);

  const maskedDataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return {
    maskedDataUrl,
    ocrText,
    confidence,
    isBlurry,
    maskedItems: Array.from(maskedItems),
  };
}

/** How wide the slip is laid out before it is saved: about the writing width of a printed page. */
const SHEET = 720;
/** Dots for each point of the page, so that small print stays sharp. */
const SHARP = 2;

/** Draws one piece of the logo, or any other drawing, with the colours the page gives it. */
async function drawDrawing(ctx: CanvasRenderingContext2D, drawing: SVGSVGElement, box: DOMRect, left: number, top: number) {
  const copy = drawing.cloneNode(true) as SVGSVGElement;
  const from = [drawing, ...drawing.querySelectorAll("*")];
  [copy, ...copy.querySelectorAll("*")].forEach((part, i) => {
    const look = getComputedStyle(from[i]);
    part.setAttribute("style", `fill:${look.fill};stroke:${look.stroke};stroke-width:${look.strokeWidth}`);
  });
  copy.setAttribute("width", String(box.width));
  copy.setAttribute("height", String(box.height));
  const picture = new Image();
  picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await picture.decode();
  ctx.drawImage(picture, box.left - left, box.top - top, box.width, box.height);
}

/** Paints the fill and the lines around one box. */
function drawBox(ctx: CanvasRenderingContext2D, look: CSSStyleDeclaration, box: DOMRect, left: number, top: number) {
  const x = box.left - left;
  const y = box.top - top;
  const round = parseFloat(look.borderTopLeftRadius) || 0;
  if (look.backgroundColor !== "rgba(0, 0, 0, 0)") {
    ctx.fillStyle = look.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(x, y, box.width, box.height, round);
    ctx.fill();
  }
  const side = (width: string, style: string) => (style === "none" ? 0 : parseFloat(width) || 0);
  const above = side(look.borderTopWidth, look.borderTopStyle);
  const below = side(look.borderBottomWidth, look.borderBottomStyle);
  const before = side(look.borderLeftWidth, look.borderLeftStyle);
  const after = side(look.borderRightWidth, look.borderRightStyle);
  if (above && below && before && after) {
    ctx.strokeStyle = look.borderTopColor;
    ctx.lineWidth = above;
    ctx.beginPath();
    ctx.roundRect(x + above / 2, y + above / 2, box.width - above, box.height - above, round);
    ctx.stroke();
    return;
  }
  const line = (color: string, ...at: [number, number, number, number]) => {
    ctx.fillStyle = color;
    ctx.fillRect(...at);
  };
  if (above) line(look.borderTopColor, x, y, box.width, above);
  if (below) line(look.borderBottomColor, x, y + box.height - below, box.width, below);
  if (before) line(look.borderLeftColor, x, y, before, box.height);
  if (after) line(look.borderRightColor, x + box.width - after, y, after, box.height);
}

/** Writes the words of one element where the page put them. Whole words are drawn, so every script stays joined. */
function drawWords(ctx: CanvasRenderingContext2D, look: CSSStyleDeclaration, node: Text, left: number, top: number) {
  const range = document.createRange();
  ctx.font = `${look.fontStyle} ${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
  ctx.letterSpacing = look.letterSpacing === "normal" ? "0px" : look.letterSpacing;
  ctx.fillStyle = look.color;
  for (const word of node.data.matchAll(/\S+/g)) {
    range.setStart(node, word.index);
    range.setEnd(node, word.index + word[0].length);
    const box = range.getClientRects()[0];
    if (!box) continue;
    const shown = look.textTransform === "uppercase" ? word[0].toUpperCase() : word[0];
    ctx.fillText(shown, box.left - left, box.top - top + ctx.measureText(shown).fontBoundingBoxAscent);
  }
}

/** A picture of the slip as it looks on a wide screen, whatever size of screen it is saved from. */
async function paint(paper: HTMLElement): Promise<HTMLCanvasElement> {
  const stage = document.createElement("div");
  stage.style.cssText = `position:fixed;left:-10000px;top:0;width:${SHEET}px;container:page / inline-size`;
  const copy = paper.cloneNode(true) as HTMLElement;
  stage.append(copy);
  document.body.append(stage);
  try {
    const parts = [copy, ...copy.querySelectorAll<HTMLElement | SVGElement>("*")];
    for (const part of parts) {
      part.style.animation = "none";
      part.style.rotate = "none";
    }
    Object.assign(copy.style, { width: "100%", margin: "0", border: "0", boxShadow: "none" });
    await document.fonts.ready;

    const { left, top, width, height } = copy.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * SHARP);
    canvas.height = Math.ceil(height * SHARP);
    const ctx = canvas.getContext("2d")!;
    ctx.scale(SHARP, SHARP);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    for (const part of parts) {
      // A drawing is painted whole, not piece by piece.
      if (part.parentElement?.closest("svg")) continue;
      if (part instanceof SVGSVGElement) {
        await drawDrawing(ctx, part, part.getBoundingClientRect(), left, top);
        continue;
      }
      const look = getComputedStyle(part);
      drawBox(ctx, look, part.getBoundingClientRect(), left, top);
      for (const node of part.childNodes) if (node instanceof Text) drawWords(ctx, look, node, left, top);
    }
    return canvas;
  } finally {
    stage.remove();
  }
}

/** Saves the slip as a PDF of one page. */
export async function downloadSlip(paper: HTMLElement, name: string): Promise<void> {
  const [canvas, { PDFDocument }] = await Promise.all([paint(paper), import("pdf-lib")]);
  const pdf = await PDFDocument.create();
  const picture = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.92));
  const [pageWidth, pageHeight, margin] = [595.28, 841.89, 36];
  const scale = Math.min((pageWidth - 2 * margin) / canvas.width, (pageHeight - 2 * margin) / canvas.height);
  const width = canvas.width * scale;
  const height = canvas.height * scale;
  pdf.addPage([pageWidth, pageHeight]).drawImage(picture, {
    x: (pageWidth - width) / 2,
    y: pageHeight - margin - height,
    width,
    height,
  });

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }));
  link.download = name;
  link.click();
  // Some phones read the file a moment after the tap, so the address is let go later.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

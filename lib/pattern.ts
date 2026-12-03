// The data model. Keep this stable: it is what gets saved, shared and (later)
// stored in a database.
//
// Grid conventions (standard graph-chart crochet):
//  - 1 square = 1 stitch
//  - Row 1 is the BOTTOM row of the chart
//  - Flat (back-and-forth) work: odd rows are worked right to left, even rows
//    left to right (flipped for left-handed crocheters)
// Cell value = palette index + 1, 0 = unfilled.

export type YarnColor = { name: string; hex: string };

export type Pattern = {
  id: string;
  title: string;
  width: number; // stitches per row
  height: number; // number of rows
  palette: YarnColor[];
  cells: number[]; // length = width * height, row-major, first row = TOP of chart
  updatedAt: number;
};

export const MIN_DIM = 4;
// Plan limits. Free is capped at 300 x 300. A paid plan can raise this to 1000
// (the canvas editor is built for it). Once accounts exist, read the limit from
// the signed-in user's plan instead of using MAX_DIM directly, and enforce it on
// the server too, since a limit that only lives in the browser can be bypassed.
export const PLAN_LIMITS = { free: 300, pro: 1000 } as const;
export const MAX_DIM = PLAN_LIMITS.free;
export const DEFAULT_W = 20;
export const DEFAULT_H = 20;
export const MAX_COLORS = 14;

// Pattern colors are user data, so they are fixed hex values and do not flip
// with light/dark mode (a pattern must look the same on every screen).
export const DEFAULT_PALETTE: YarnColor[] = [
  { name: "Black", hex: "#000" },
  { name: "White", hex: "#fff" },
  { name: "Olive", hex: "#556b2f" },
  { name: "Burgundy", hex: "#4a1228" },
  { name: "Rose", hex: "#b5546b" },
  { name: "Mustard", hex: "#c9a227" },
  { name: "Sage", hex: "#8a9a5b" },
];

export const EMPTY_CELL =
  "color-mix(in srgb, var(--foreground) 10%, transparent)";

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export function blankPattern(width = DEFAULT_W, height = DEFAULT_H): Pattern {
  return {
    id: newId(),
    title: "Untitled pattern",
    width,
    height,
    palette: DEFAULT_PALETTE.map((c) => ({ ...c })),
    cells: Array(width * height).fill(0),
    updatedAt: Date.now(),
  };
}

// Anchored bottom-left so existing rows keep their row numbers (row 1 stays
// row 1) when you add rows or columns.
export function resizeCells(
  cells: number[],
  fromW: number,
  fromH: number,
  toW: number,
  toH: number,
): number[] {
  const next = Array(toW * toH).fill(0);
  const w = Math.min(fromW, toW);
  const h = Math.min(fromH, toH);
  for (let dy = 0; dy < h; dy++)
    for (let x = 0; x < w; x++)
      next[(toH - 1 - dy) * toW + x] = cells[(fromH - 1 - dy) * fromW + x];
  return next;
}

/* ---------- Instructions ---------- */

export type Run = { value: number; count: number };
export type RowInstruction = {
  row: number;
  direction: "right to left" | "left to right";
  runs: Run[];
};

export function buildInstructions(
  p: Pattern,
  leftHanded = false,
): RowInstruction[] {
  const out: RowInstruction[] = [];
  for (let row = 1; row <= p.height; row++) {
    const r = p.height - row; // row 1 = bottom = last array row
    const slice = p.cells.slice(r * p.width, (r + 1) * p.width);
    const rtl = (row % 2 === 1) !== leftHanded;
    const seq = rtl ? [...slice].reverse() : slice;
    const runs: Run[] = [];
    for (const v of seq) {
      const last = runs[runs.length - 1];
      if (last && last.value === v) last.count++;
      else runs.push({ value: v, count: 1 });
    }
    out.push({ row, direction: rtl ? "right to left" : "left to right", runs });
  }
  return out;
}

export const colorName = (p: Pattern, value: number) =>
  value ? (p.palette[value - 1]?.name ?? "Unknown") : "unfilled";

export const describeRuns = (p: Pattern, runs: Run[]) =>
  runs.map((r) => `${r.count} ${colorName(p, r.value)}`).join(", ");

export function instructionsText(p: Pattern, leftHanded = false): string {
  const lines = [
    `${p.title}`,
    `${p.width} stitches x ${p.height} rows`,
    "",
    ...buildInstructions(p, leftHanded).map(
      (r) => `Row ${r.row} (${r.direction}): ${describeRuns(p, r.runs)}`,
    ),
  ];
  return lines.join("\n");
}

export type ColorCount = {
  value: number;
  name: string;
  hex: string | null;
  count: number;
};

export function colorCounts(p: Pattern): ColorCount[] {
  const counts = new Map<number, number>();
  for (const v of p.cells) counts.set(v, (counts.get(v) ?? 0) + 1);
  const rows: ColorCount[] = p.palette
    .map((c, i) => ({
      value: i + 1,
      name: c.name,
      hex: c.hex,
      count: counts.get(i + 1) ?? 0,
    }))
    .filter((c) => c.count > 0);
  const unfilled = counts.get(0) ?? 0;
  if (unfilled)
    rows.push({ value: 0, name: "Unfilled", hex: null, count: unfilled });
  return rows;
}

/* ---------- Canvas (thumbnails and PNG export) ---------- */

export function drawPattern(
  canvas: HTMLCanvasElement,
  p: Pick<Pattern, "width" | "height" | "palette" | "cells">,
  px: number,
  opts: { grid?: boolean; background?: string } = {},
) {
  canvas.width = p.width * px;
  canvas.height = p.height * px;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = opts.background ?? "#f5eedf";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  p.cells.forEach((v, i) => {
    if (!v) return;
    ctx.fillStyle = p.palette[v - 1]?.hex ?? "#000";
    ctx.fillRect((i % p.width) * px, Math.floor(i / p.width) * px, px, px);
  });
  if (opts.grid) {
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= p.width; x++) {
      ctx.beginPath();
      ctx.moveTo(x * px + 0.5, 0);
      ctx.lineTo(x * px + 0.5, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= p.height; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * px + 0.5);
      ctx.lineTo(canvas.width, y * px + 0.5);
      ctx.stroke();
    }
  }
}

export function rgbToHex(r: number, g: number, b: number) {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export async function sampleImageColor(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load image"));
      el.src = url;
    });

    const maxSide = 120;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d");
    if (!ctx) return "#888888";

    ctx.drawImage(img, 0, 0, w, h);

    // Sample the center 40% region to focus on the yarn subject rather than edges.
    const x0 = Math.floor(w * 0.3);
    const y0 = Math.floor(h * 0.3);
    const sw = Math.max(1, Math.floor(w * 0.4));
    const sh = Math.max(1, Math.floor(h * 0.4));
    const { data } = ctx.getImageData(x0, y0, sw, sh);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      rSum += data[i];
      gSum += data[i + 1];
      bSum += data[i + 2];
      count++;
    }

    if (!count) return "#888888";
    return rgbToHex(rSum / count, gSum / count, bSum / count);
  } finally {
    URL.revokeObjectURL(url);
  }
}

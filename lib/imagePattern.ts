// Turns a photo into a crochet chart, entirely in the browser (nothing is uploaded).
//
// 1. loadSource: read the file and shrink it to at most 640px on the long side
// 2. sampleGrid: average the pixels inside each grid cell
// 3. quantizeSample: reduce those colors to a small yarn palette

import { uniqueColorNames } from "./colorNames";
import type { YarnColor } from "./pattern";

type RGB = [number, number, number];

const SAMPLE_MAX_PX = 960;
const MAX_FILE_MB = 25;

export type Source = { data: ImageData; width: number; height: number };

export function loadSource(
  file: File,
): Promise<{ source: Source; url: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      return reject(
        new Error("That file isn’t an image. Try a JPG, PNG or WebP."),
      );
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      return reject(
        new Error(`That photo is over ${MAX_FILE_MB} MB. Try a smaller one.`),
      );
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(
          1,
          SAMPLE_MAX_PX / Math.max(img.naturalWidth, img.naturalHeight),
        );
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("no canvas");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);
        resolve({
          source: {
            data: ctx.getImageData(0, 0, width, height),
            width,
            height,
          },
          url,
        });
      } catch {
        URL.revokeObjectURL(url);
        reject(new Error("Couldn’t read that image. Try a JPG or PNG."));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn’t open that image. Try a JPG or PNG."));
    };
    img.src = url;
  });
}

export type GridSample = { w: number; h: number; rgb: (RGB | null)[] };

// Average color of each cell. Mostly transparent cells (like the background of a
// logo) come back as null and end up unfilled.
export function sampleGrid(src: Source, w: number, h: number): GridSample {
  const { data: px, width: sw, height: sh } = src.data;
  const rgb: (RGB | null)[] = new Array(w * h);
  for (let cy = 0; cy < h; cy++) {
    const y0 = Math.floor((cy * sh) / h);
    const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * sh) / h));
    for (let cx = 0; cx < w; cx++) {
      const x0 = Math.floor((cx * sw) / w);
      const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * sw) / w));
      let r = 0,
        g = 0,
        b = 0,
        a = 0,
        n = 0;
      for (let y = y0; y < Math.min(y1, sh); y++) {
        for (let x = x0; x < Math.min(x1, sw); x++) {
          const i = (y * sw + x) * 4;
          const al = px[i + 3];
          r += px[i] * al;
          g += px[i + 1] * al;
          b += px[i + 2] * al;
          a += al;
          n++;
        }
      }
      rgb[cy * w + cx] = n && a / n >= 128 ? [r / a, g / a, b / a] : null;
    }
  }
  return { w, h, rgb };
}

/* ---------- quantizing ---------- */

const d2 = (a: RGB, b: RGB) =>
  2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2;

const mean = (pts: RGB[]): RGB => {
  let r = 0,
    g = 0,
    b = 0;
  for (const p of pts) {
    r += p[0];
    g += p[1];
    b += p[2];
  }
  return [r / pts.length, g / pts.length, b / pts.length];
};

function medianCut(points: RGB[], k: number): RGB[] {
  const boxes: RGB[][] = [points.slice()];
  while (boxes.length < k) {
    let bi = -1,
      best = 0,
      bch = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const lo = [255, 255, 255],
        hi = [0, 0, 0];
      for (const p of box)
        for (let c = 0; c < 3; c++) {
          if (p[c] < lo[c]) lo[c] = p[c];
          if (p[c] > hi[c]) hi[c] = p[c];
        }
      const ranges = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
      const ch = ranges.indexOf(Math.max(...ranges));
      const score = ranges[ch] * Math.sqrt(box.length);
      if (score > best) {
        best = score;
        bi = i;
        bch = ch;
      }
    });
    if (bi < 0) break;
    const box = boxes[bi];
    box.sort((x, y) => x[bch] - y[bch]);
    const mid = box.length >> 1;
    boxes.splice(bi, 1, box.slice(0, mid), box.slice(mid));
  }
  return boxes.map(mean);
}

const nearest = (p: RGB, centers: RGB[]) => {
  let bi = 0,
    bd = Infinity;
  for (let i = 0; i < centers.length; i++) {
    const d = d2(p, centers[i]);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  return bi;
};

// A few rounds of k-means to tidy up the median-cut result.
function refine(points: RGB[], centers: RGB[], rounds = 8): RGB[] {
  let cs = centers;
  for (let r = 0; r < rounds; r++) {
    const groups: RGB[][] = cs.map(() => []);
    for (const p of points) groups[nearest(p, cs)].push(p);
    cs = cs.map((c, i) => (groups[i].length ? mean(groups[i]) : c));
  }
  return cs;
}

export function quantize(points: RGB[], k: number): RGB[] {
  if (!points.length) return [];
  const distinct = new Map<number, RGB>();
  for (const p of points) {
    const key =
      (Math.round(p[0]) << 16) | (Math.round(p[1]) << 8) | Math.round(p[2]);
    if (!distinct.has(key))
      distinct.set(key, [Math.round(p[0]), Math.round(p[1]), Math.round(p[2])]);
    if (distinct.size > k) break;
  }
  if (distinct.size <= k) return [...distinct.values()];
  // Big grids have tens of thousands of cells. Learning the palette from an even
  // sample gives the same colors much faster; every cell is still assigned afterwards.
  const MAX_TRAIN = 12000;
  const step = Math.ceil(points.length / MAX_TRAIN);
  const train = step > 1 ? points.filter((_, i) => i % step === 0) : points;
  return refine(train, medianCut(train, k));
}

const toHex = (c: RGB) =>
  "#" +
  c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

export type ImportResult = {
  cells: number[]; // 0 = unfilled, otherwise palette index + 1
  palette: YarnColor[];
  counts: number[]; // stitches per palette color
};

export function quantizeSample(sample: GridSample, k: number): ImportResult {
  const pts = sample.rgb.filter((c): c is RGB => c !== null);
  const centers = quantize(pts, k);
  const assign = sample.rgb.map((c) => (c ? nearest(c, centers) : -1));

  const raw = new Array(centers.length).fill(0);
  for (const a of assign) if (a >= 0) raw[a]++;
  // Most-used colors first; drop colors nothing ended up using.
  const order = raw
    .map((count, i) => ({ i, count }))
    .filter((o) => o.count > 0)
    .sort((a, b) => b.count - a.count);
  const remap = new Map(order.map((o, n) => [o.i, n]));

  const hexes = order.map((o) => toHex(centers[o.i]));
  const names = uniqueColorNames(hexes);
  return {
    cells: assign.map((a) => (a < 0 ? 0 : (remap.get(a) as number) + 1)),
    palette: hexes.map((hex, n) => ({ name: names[n], hex })),
    counts: order.map((o) => o.count),
  };
}

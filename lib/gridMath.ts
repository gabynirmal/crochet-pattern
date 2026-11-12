// Pure geometry helpers for the canvas grid editor (kept separate so they're easy to test).

export const GUTTER = 30; // width of the row-number column
export const PAD = 8; // breathing room around the grid
export const MIN_ZOOM = 0.5;
export const MAX_CELL_PX = 48; // biggest a square can get on screen

// Square size (in screen px) at 100% zoom: the largest that fits the whole grid.
// The extra 1px keeps rounding from creating a scrollbar at 100%.
export function fitCellSize(
  vw: number,
  vh: number,
  cols: number,
  rows: number,
) {
  if (vw <= 0 || vh <= 0) return 10;
  const byWidth = (vw - GUTTER - 2 * PAD - 1) / cols;
  const byHeight = (vh - 2 * PAD - 1) / rows;
  return Math.max(0.5, Math.min(byWidth, byHeight));
}

export const maxZoomFor = (fit: number) => Math.max(4, MAX_CELL_PX / fit);

// Zoom slider is logarithmic so it feels even from 50% up to 2000%+.
export const zoomToSlider = (zoom: number, maxZoom: number) =>
  Math.round((1000 * Math.log(zoom / MIN_ZOOM)) / Math.log(maxZoom / MIN_ZOOM));
export const sliderToZoom = (v: number, maxZoom: number) =>
  MIN_ZOOM * Math.pow(maxZoom / MIN_ZOOM, v / 1000);

// Gap between squares shrinks as they get smaller.
export const gapFor = (cell: number) => (cell >= 18 ? 2 : cell >= 5 ? 1 : 0);

// Show a row number only as often as there's room for it.
export const rowLabelStep = (cell: number) =>
  [1, 5, 10, 25, 50, 100, 250].find((s) => s * cell >= 14) ?? 250;

// Every square on the straight line between two squares (Bresenham), so fast
// mouse movement doesn't leave gaps in a stroke.
export function cellsOnLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): [number, number][] {
  const out: [number, number][] = [];
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    out.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
  return out;
}

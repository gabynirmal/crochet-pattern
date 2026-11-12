"use client";

import { useEffect, useRef } from "react";
import type { YarnColor } from "@/lib/pattern";

// Draws a chart to a canvas. Used for previews where thousands of <div> cells
// would be wasteful and nothing needs to be clickable.
export function GridPreview({
  width,
  height,
  cells,
  palette,
  label,
}: {
  width: number;
  height: number;
  cells: number[];
  palette: YarnColor[];
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // Keep the drawing under ~2400px so a 300-wide grid doesn't use huge memory.
    const cell = Math.max(
      4,
      Math.min(16, Math.floor(2400 / Math.max(width, height))),
    );
    const gap = cell >= 10 ? 2 : 1;
    canvas.width = width * cell;
    canvas.height = height * cell;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    cells.forEach((v, i) => {
      const x = (i % width) * cell + gap / 2;
      const y = Math.floor(i / width) * cell + gap / 2;
      ctx.fillStyle = v ? palette[v - 1].hex : "rgba(128,128,128,0.18)";
      ctx.beginPath();
      if (cell >= 10 && typeof ctx.roundRect === "function")
        ctx.roundRect(x, y, cell - gap, cell - gap, 3);
      else ctx.rect(x, y, cell - gap, cell - gap);
      ctx.fill();
    });
  }, [width, height, cells, palette]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      style={{ width: "100%", height: "100%", objectFit: "contain" }}
    />
  );
}

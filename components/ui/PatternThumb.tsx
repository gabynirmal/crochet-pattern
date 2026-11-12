"use client";

import { useEffect, useRef } from "react";
import { drawPattern, type Pattern } from "@/lib/pattern";

export function PatternThumb({ pattern }: { pattern: Pattern }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const px = Math.max(
      3,
      Math.min(10, Math.floor(240 / Math.max(pattern.width, pattern.height))),
    );
    drawPattern(ref.current, pattern, px);
  }, [pattern]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`Preview of ${pattern.title}`}
      style={{
        width: "100%",
        aspectRatio: `${pattern.width} / ${pattern.height}`,
        borderRadius: 12,
        imageRendering: "pixelated",
        display: "block",
      }}
    />
  );
}

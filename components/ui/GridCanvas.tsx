"use client";

import {
  Box,
  Flex,
  Text,
  Button,
  Slider,
  IconButton,
  chakra,
} from "@chakra-ui/react";
import { FaPlus, FaMinus, FaPen, FaEraser, FaHand } from "react-icons/fa6";
import { useTheme } from "next-themes";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  GUTTER,
  MIN_ZOOM,
  PAD,
  cellsOnLine,
  fitCellSize,
  gapFor,
  maxZoomFor,
  rowLabelStep,
  sliderToZoom,
  zoomToSlider,
} from "@/lib/gridMath";
import type { YarnColor } from "@/lib/pattern";

const EMPTY = "rgba(128,128,128,0.2)";

type InteractionMode = "draw" | "erase" | "pan";

// Server rendering has no layout effects; fall back so React doesn't warn.
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const textButton = {
  fontWeight: "medium",
  textDecoration: "underline",
  textDecorationColor: "var(--emphasis)",
  textDecorationThickness: "2px",
  textUnderlineOffset: "5px",
  transition: "color 0.2s ease",
  _hover: { color: "var(--emphasis)" },
  _disabled: { opacity: 0.4, cursor: "not-allowed" },
  _focusVisible: { outline: "2px solid var(--emphasis)", outlineOffset: "4px" },
} as const;

const roundButton = {
  boxSize: "32px",
  borderRadius: "full",
  border: "1px solid var(--line)",
  fontSize: "lg",
  lineHeight: "1",
  transition: "background-color 0.2s ease",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  _hover: { bgColor: "var(--surface)" },
  _disabled: { opacity: 0.4, cursor: "not-allowed" },
  _focusVisible: { outline: "2px solid var(--emphasis)", outlineOffset: "3px" },
} as const;

type Latest = {
  width: number;
  height: number;
  cells: number[];
  palette: YarnColor[];
  tool: number;
  cell: number;
  offsetX: number;
  offsetY: number;
  vp: { w: number; h: number };
  zoom: number;
  maxZoom: number;
};

// Where the grid sits inside the visible canvas right now (depends on scrolling).
function getGeom(L: Latest, el: HTMLElement | null) {
  const ox = L.offsetX + GUTTER + PAD - (el?.scrollLeft ?? 0);
  const oy = L.offsetY + PAD - (el?.scrollTop ?? 0);
  return { cell: L.cell, ox, oy, left: Math.max(ox, GUTTER) };
}

export function GridCanvas({
  width,
  height,
  cells,
  palette,
  tool,
  onCommit,
}: {
  width: number;
  height: number;
  cells: number[];
  palette: YarnColor[];
  tool: number;
  onCommit: (cells: number[]) => void;
}) {
  const { resolvedTheme } = useTheme();
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hover = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);

  const [vp, setVp] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [mode, setMode] = useState<InteractionMode>("draw");

  // A stroke paints into a private copy, and is committed once when you let go.
  const stroke = useRef<{
    id: number;
    mode: number;
    work: number[];
    last: [number, number] | null;
    changed: boolean;
  } | null>(null);
  const panDrag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const focal = useRef<{
    cx: number;
    cy: number;
    mx: number;
    my: number;
  } | null>(null);

  // ---- geometry ----
  const fit = fitCellSize(vp.w, vp.h, width, height);
  const maxZoom = maxZoomFor(fit);
  const z = Math.min(zoom, maxZoom);
  const cell = fit * z;
  const contentW = GUTTER + 2 * PAD + width * cell;
  const contentH = 2 * PAD + height * cell;
  const offsetX = Math.max(0, (vp.w - contentW) / 2);
  const offsetY = Math.max(0, (vp.h - contentH) / 2);
  const sizerW = Math.max(contentW, vp.w);
  const sizerH = Math.max(contentH, vp.h);

  // Always-current values for handlers that outlive a single render.
  const latest = useRef<Latest>({
    width,
    height,
    cells,
    palette,
    tool,
    cell,
    offsetX,
    offsetY,
    vp,
    zoom: z,
    maxZoom,
  });
  useIsoLayoutEffect(() => {
    latest.current = {
      width,
      height,
      cells,
      palette,
      tool,
      cell,
      offsetX,
      offsetY,
      vp,
      zoom: z,
      maxZoom,
    };
  });

  useEffect(() => {
    // Keep the stored zoom within the newly available range after a resize.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (zoom > maxZoom) setZoom(maxZoom);
  }, [zoom, maxZoom]);

  // Switch back to draw mode when a yarn tool is selected.
  useEffect(() => {
    setMode("draw");
  }, [tool]);

  // ---- drawing ----
  const draw = useCallback(() => {
    const cv = canvas.current;
    const el = scroller.current;
    if (!cv || !el) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const L = latest.current;
    const dpr = window.devicePixelRatio || 1;
    const vw = L.vp.w;
    const vh = L.vp.h;
    const pw = Math.round(vw * dpr);
    const ph = Math.round(vh * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    const { cell: cs, ox, oy, left } = getGeom(L, el);
    const data = stroke.current?.work ?? L.cells;
    const gap = gapFor(cs);
    const rounded = cs >= 14 && typeof ctx.roundRect === "function";
    const c0 = Math.max(0, Math.floor((left - ox) / cs));
    const c1 = Math.min(L.width - 1, Math.floor((vw - ox) / cs));
    const r0 = Math.max(0, Math.floor(-oy / cs));
    const r1 = Math.min(L.height - 1, Math.floor((vh - oy) / cs));

    // Squares are clipped so they slide under the row numbers instead of over them.
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, Math.max(0, vw - left), vh);
    ctx.clip();
    for (let r = r0; r <= r1; r++) {
      const y0 = Math.round(oy + r * cs);
      const h = Math.max(1, Math.round(oy + (r + 1) * cs) - y0 - gap);
      for (let c = c0; c <= c1; c++) {
        const x0 = Math.round(ox + c * cs);
        const w = Math.max(1, Math.round(ox + (c + 1) * cs) - x0 - gap);
        const v = data[r * L.width + c];
        ctx.fillStyle = v ? (L.palette[v - 1]?.hex ?? "#000") : EMPTY;
        if (rounded) {
          ctx.beginPath();
          ctx.roundRect(x0, y0, w, h, 3);
          ctx.fill();
        } else {
          ctx.fillRect(x0, y0, w, h);
        }
      }
    }
    ctx.restore();

    // Row numbers: stay next to the grid, then pin to the left edge when scrolled.
    const gx = Math.max(0, ox - GUTTER);
    const step = rowLabelStep(cs);
    ctx.fillStyle = getComputedStyle(cv).color;
    ctx.globalAlpha = 0.6;
    ctx.font = "10px 'Helvetica Neue', Helvetica, Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let r = r0; r <= r1; r++) {
      const rowNo = L.height - r; // row 1 is the bottom row
      if (rowNo === 1 || rowNo % step === 0) {
        ctx.fillText(String(rowNo), gx + GUTTER - 6, oy + (r + 0.5) * cs);
      }
    }
    ctx.globalAlpha = 1;
  }, []);

  // Redraws just the squares that changed during a stroke.
  const drawIndices = useCallback((idxs: number[]) => {
    const cv = canvas.current;
    const el = scroller.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !el || !ctx) return;
    const L = latest.current;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { cell: cs, ox, oy, left } = getGeom(L, el);
    const data = stroke.current?.work ?? L.cells;
    const gap = gapFor(cs);
    const rounded = cs >= 14 && typeof ctx.roundRect === "function";
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, Math.max(0, L.vp.w - left), L.vp.h);
    ctx.clip();
    for (const i of idxs) {
      const r = Math.floor(i / L.width);
      const c = i % L.width;
      const x0 = Math.round(ox + c * cs);
      const y0 = Math.round(oy + r * cs);
      const w = Math.max(1, Math.round(ox + (c + 1) * cs) - x0 - gap);
      const h = Math.max(1, Math.round(oy + (r + 1) * cs) - y0 - gap);
      ctx.clearRect(x0, y0, w, h);
      const v = data[i];
      ctx.fillStyle = v ? (L.palette[v - 1]?.hex ?? "#000") : EMPTY;
      if (rounded) {
        ctx.beginPath();
        ctx.roundRect(x0, y0, w, h, 3);
        ctx.fill();
      } else {
        ctx.fillRect(x0, y0, w, h);
      }
    }
    ctx.restore();
  }, []);

  // ---- zoom (keeps the point under the cursor in place) ----
  const zoomTo = useCallback((target: number, mx?: number, my?: number) => {
    const L = latest.current;
    const nz = Math.min(L.maxZoom, Math.max(MIN_ZOOM, target));
    if (nz === L.zoom) return;
    const g = getGeom(L, scroller.current);
    const px = mx ?? L.vp.w / 2;
    const py = my ?? L.vp.h / 2;
    focal.current = {
      cx: (px - g.ox) / g.cell,
      cy: (py - g.oy) / g.cell,
      mx: px,
      my: py,
    };
    setZoom(nz);
  }, []);

  useIsoLayoutEffect(() => {
    latest.current = {
      width,
      height,
      cells,
      palette,
      tool,
      cell,
      offsetX,
      offsetY,
      vp,
      zoom: z,
      maxZoom,
    };
    const el = scroller.current;
    if (el && focal.current) {
      const f = focal.current;
      focal.current = null;
      el.scrollLeft = offsetX + GUTTER + PAD + f.cx * cell - f.mx;
      el.scrollTop = offsetY + PAD + f.cy * cell - f.my;
    }
    draw();
  }, [
    draw,
    vp.w,
    vp.h,
    cell,
    offsetX,
    offsetY,
    width,
    height,
    cells,
    palette,
    resolvedTheme,
  ]);

  // Theme colors fade in over 0.3s, so redraw the row numbers once that's done.
  useEffect(() => {
    const t = setTimeout(draw, 400);
    return () => clearTimeout(t);
  }, [draw, resolvedTheme]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () =>
      setVp((prev) =>
        prev.w === el.clientWidth && prev.h === el.clientHeight
          ? prev
          : { w: el.clientWidth, h: el.clientHeight },
      );
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  // Ctrl/Cmd + scroll wheel (and trackpad pinch) zooms the grid only. This needs a
  // non-passive listener so the browser doesn't zoom the whole page instead.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomTo(
        latest.current.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1),
        e.clientX - rect.left,
        e.clientY - rect.top,
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onScroll = () => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      draw();
    });
  };

  // ---- pointer input ----
  const cellAt = (e: React.PointerEvent): [number, number] | null => {
    const cv = canvas.current;
    if (!cv) return null;
    const rect = cv.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const L = latest.current;
    const g = getGeom(L, scroller.current);
    if (x < g.left) return null;
    const c = Math.floor((x - g.ox) / g.cell);
    const r = Math.floor((y - g.oy) / g.cell);
    return c >= 0 && c < L.width && r >= 0 && r < L.height ? [c, r] : null;
  };

  const paintTo = (c: number, r: number) => {
    const s = stroke.current;
    if (!s) return;
    const L = latest.current;
    const pts = s.last
      ? cellsOnLine(s.last[0], s.last[1], c, r)
      : [[c, r] as [number, number]];
    const changed: number[] = [];
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x >= L.width || y >= L.height) continue;
      const i = y * L.width + x;
      if (s.work[i] !== s.mode) {
        s.work[i] = s.mode;
        changed.push(i);
      }
    }
    s.last = [c, r];
    if (changed.length) {
      s.changed = true;
      drawIndices(changed);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = scroller.current;
    if (mode === "pan") {
      // Mouse/pen: drag to scroll. Touch scrolls natively (see touch-action below).
      if (e.pointerType !== "touch" && el) {
        panDrag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          left: el.scrollLeft,
          top: el.scrollTop,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }
    if (stroke.current) return; // ignore a second finger
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const hit = cellAt(e);
    if (!hit) return;
    const L = latest.current;
    const work = L.cells.slice();
    stroke.current = {
      id: e.pointerId,
      mode: mode === "erase" ? 0 : L.tool,
      work,
      last: null,
      changed: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    paintTo(hit[0], hit[1]);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = panDrag.current;
    const el = scroller.current;
    if (d && el) {
      el.scrollLeft = d.left - (e.clientX - d.x);
      el.scrollTop = d.top - (e.clientY - d.y);
      return;
    }
    const hit = cellAt(e);
    if (hover.current) {
      hover.current.textContent = hit
        ? `Row ${latest.current.height - hit[1]} · Stitch ${hit[0] + 1}`
        : "";
    }
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    if (hit) paintTo(hit[0], hit[1]);
    else s.last = null;
  };

  const endPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panDrag.current?.id === e.pointerId) panDrag.current = null;
    const s = stroke.current;
    if (s && s.id === e.pointerId) {
      stroke.current = null;
      if (s.changed) onCommit(s.work);
    }
  };

  const sliderValue = zoomToSlider(Math.max(MIN_ZOOM, z), maxZoom);

  return (
    <Flex direction="column" flex="1" minH="0">
      {/* Zoom & tool controls: these only affect the grid below, not the page */}
      <Flex
        align="center"
        gap="6"
        mb="2"
        wrap="wrap"
        fontSize="sm"
        flexShrink={0}
      >
        <Flex gap={3} justifyContent="center" alignItems={"center"}>
          <IconButton
            unstyled
            type="button"
            aria-label="Zoom out"
            {...roundButton}
            disabled={z <= MIN_ZOOM}
            onClick={() => zoomTo(z - 0.1)}
          >
            <FaMinus size={12} />
          </IconButton>

          <Slider.Root
            min={0}
            max={1000}
            step={1}
            value={[sliderValue]}
            onValueChange={(details) =>
              zoomTo(sliderToZoom(details.value[0], maxZoom))
            }
            flex="1"
            minW="200px"
            maxW="240px"
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Range bg="var(--emphasis)" />
              </Slider.Track>
              <Slider.Thumb index={0} borderColor="var(--emphasis)" />
            </Slider.Control>
          </Slider.Root>

          <IconButton
            unstyled
            type="button"
            aria-label="Zoom in"
            {...roundButton}
            disabled={z >= maxZoom}
            onClick={() => zoomTo(z + 0.1)}
          >
            <FaPlus size={12} />
          </IconButton>
          <Text opacity={0.7}>{Math.round(z * 100)}%</Text>
        </Flex>

        <Button unstyled {...textButton} onClick={() => zoomTo(1)}>
          Fit
        </Button>

        <Flex gap="1.5" align="center">
          <IconButton
            unstyled
            type="button"
            aria-label="Draw"
            title="Draw"
            aria-pressed={mode === "draw"}
            {...roundButton}
            bgColor={mode === "draw" ? "var(--surface)" : undefined}
            borderColor={mode === "draw" ? "var(--emphasis)" : "var(--line)"}
            color={mode === "draw" ? "var(--emphasis)" : undefined}
            onClick={() => setMode("draw")}
          >
            <FaPen size={10} />
          </IconButton>

          <IconButton
            unstyled
            type="button"
            aria-label="Erase"
            title="Erase"
            aria-pressed={mode === "erase"}
            {...roundButton}
            bgColor={mode === "erase" ? "var(--surface)" : undefined}
            borderColor={mode === "erase" ? "var(--emphasis)" : "var(--line)"}
            color={mode === "erase" ? "var(--emphasis)" : undefined}
            onClick={() => setMode("erase")}
          >
            <FaEraser size={12} />
          </IconButton>

          <IconButton
            unstyled
            type="button"
            aria-label="Pan"
            title="Pan"
            aria-pressed={mode === "pan"}
            {...roundButton}
            bgColor={mode === "pan" ? "var(--surface)" : undefined}
            borderColor={mode === "pan" ? "var(--emphasis)" : "var(--line)"}
            color={mode === "pan" ? "var(--emphasis)" : undefined}
            onClick={() => setMode("pan")}
          >
            <FaHand size={12} />
          </IconButton>
        </Flex>

        <Text ml="auto" opacity={0.7} minW="9em" textAlign="right">
          <chakra.span ref={hover} />
        </Text>
      </Flex>

      {/* This box scrolls. The canvas stays pinned to it and draws only what is visible. */}
      <Box
        ref={scroller}
        flex="1"
        minH="0"
        overflow="auto"
        overscrollBehavior="contain"
        borderRadius="12px"
        onScroll={onScroll}
      >
        <Box position="relative" style={{ width: sizerW, height: sizerH }}>
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${width} stitches by ${height} rows chart`}
            style={{
              position: "sticky",
              top: 0,
              left: 0,
              display: "block",
              width: vp.w,
              height: vp.h,
              color: "var(--foreground)",
              touchAction: mode === "pan" ? "pan-x pan-y" : "none",
              cursor:
                mode === "pan"
                  ? "grab"
                  : mode === "erase"
                    ? "cell"
                    : "crosshair",
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            onPointerLeave={() => {
              if (hover.current) hover.current.textContent = "";
            }}
          />
        </Box>
      </Box>
    </Flex>
  );
}

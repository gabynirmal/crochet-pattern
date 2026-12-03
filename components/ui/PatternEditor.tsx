"use client";

import {
  Box,
  Button,
  Flex,
  Grid,
  Input,
  Text,
  ColorPicker,
  HStack,
  Portal,
  parseColor,
} from "@chakra-ui/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  MAX_COLORS,
  MAX_DIM,
  MIN_DIM,
  blankPattern,
  drawPattern,
  resizeCells,
  type Pattern,
} from "@/lib/pattern";
import { getPattern, savePattern } from "@/lib/storage";
import { sampleImageColor } from "@/lib/pattern";
import { GridCanvas } from "./GridCanvas";
import { PatternInstructions } from "./PatternInstructions";

const textButton = {
  cursor: "pointer",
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

const fieldProps = {
  w: "full",
  px: "3",
  py: "2",
  borderRadius: "10px",
  border: "1px solid var(--line)",
  bgColor: "var(--surface)",
  color: "var(--foreground)",
  _focusVisible: { outline: "2px solid var(--emphasis)", outlineOffset: "2px" },
} as const;

type Snap = { width: number; height: number; cells: number[] };

// Undo keeps whole copies of the chart, so big charts keep fewer steps.
const historyLimit = (cellCount: number) =>
  Math.min(100, Math.max(8, Math.floor(3_000_000 / cellCount)));

function DimInput({
  id,
  label,
  value,
  onCommit,
}: {
  id: string;
  label: string;
  value: number;
  onCommit: (n: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  const parse = (s: string) => {
    const n = Math.round(Number(s));
    return s.trim() && Number.isFinite(n) ? n : null;
  };

  // Apply live: every valid number in range updates the grid immediately.
  // Half-typed values (like "1" on the way to "15") are left alone until valid.
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setDraft(next);
    const n = parse(next);
    if (n !== null && n >= MIN_DIM && n <= MAX_DIM) onCommit(n);
  };

  // On leaving the field, clamp anything out of range (or empty) to a valid size.
  const onBlur = () => {
    const n = parse(draft);
    if (n === null) return setDraft(String(value));
    const clamped = Math.min(MAX_DIM, Math.max(MIN_DIM, n));
    setDraft(String(clamped));
    onCommit(clamped);
  };

  return (
    <Box flex="1" minW="0">
      <label htmlFor={id}>
        <Text fontSize="sm" mb="1" opacity={0.7}>
          {label}
        </Text>
      </label>
      <Input
        unstyled
        id={id}
        type="number"
        inputMode="numeric"
        min={MIN_DIM}
        max={MAX_DIM}
        value={draft}
        onChange={onChange}
        onBlur={onBlur}
        onKeyDown={(e) =>
          e.key === "Enter" && (e.target as HTMLInputElement).blur()
        }
        {...fieldProps}
      />
    </Box>
  );
}

export function PatternEditor({ id }: { id?: string }) {
  const router = useRouter();
  const [p, setP] = useState<Pattern>(() => blankPattern());
  const [tool, setTool] = useState(1);
  const [past, setPast] = useState<Snap[]>([]);
  const [future, setFuture] = useState<Snap[]>([]);
  const [status, setStatus] = useState("");
  const instructionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    const found = getPattern(id);
    // This is a browser-only localStorage read; hydration starts from a blank pattern.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (found) setP(found);
    else setStatus("That pattern wasn’t found on this device.");
  }, [id]);

  const snap = (): Snap => ({
    width: p.width,
    height: p.height,
    cells: p.cells,
  });
  const pushHistory = () => {
    const limit = historyLimit(p.width * p.height);
    setPast((h) => [...h.slice(-(limit - 1)), snap()]);
    setFuture([]);
    setStatus("");
  };
  const apply = (s: Snap) => setP((cur) => ({ ...cur, ...s }));

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [snap(), ...f]);
    apply(past[past.length - 1]);
    setPast((h) => h.slice(0, -1));
  };
  const redo = () => {
    if (!future.length) return;
    setPast((h) => [...h, snap()]);
    apply(future[0]);
    setFuture((f) => f.slice(1));
  };
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        if (!past.length) return;
        e.preventDefault();
        undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        if (!future.length) return;
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [past.length, future.length, undo, redo]);

  // One paint stroke = one undo step.
  const commitCells = (cells: number[]) => {
    pushHistory();
    setP((cur) => ({ ...cur, cells }));
  };

  const changeDims = (width: number, height: number) => {
    if (width === p.width && height === p.height) return;
    pushHistory();
    setP((cur) => ({
      ...cur,
      width,
      height,
      cells: resizeCells(cur.cells, cur.width, cur.height, width, height),
    }));
  };

  const updateColor = (patch: Partial<{ name: string; hex: string }>) =>
    setP((cur) => ({
      ...cur,
      palette: cur.palette.map((c, i) =>
        i === tool - 1 ? { ...c, ...patch } : c,
      ),
    }));

  const addColor = () => {
    if (p.palette.length >= MAX_COLORS) return;
    setP((cur) => ({
      ...cur,
      palette: [
        ...cur.palette,
        { name: `Color ${cur.palette.length + 1}`, hex: "#888888" },
      ],
    }));
    setTool(p.palette.length + 1);
  };

  const selected = p.palette[tool - 1] ?? p.palette[0];
  const unfilled = p.cells.reduce((n, v) => n + (v === 0 ? 1 : 0), 0);

  const fillEmpty = () => {
    if (!unfilled) return;
    pushHistory();
    setP((cur) => ({
      ...cur,
      cells: cur.cells.map((v) => (v === 0 ? tool : v)),
    }));
    setStatus(`Filled ${unfilled} empty squares with ${selected.name}.`);
  };

  const save = () => {
    const ok = savePattern(p);
    setStatus(
      ok
        ? "Saved to this device."
        : "Couldn’t save: this device’s storage is full. Delete some saved patterns, or download a PNG.",
    );
    if (ok && !id) router.replace(`/create/${p.id}`);
  };

  const exportPng = () => {
    // Keep the image under ~4000px so very large charts still export.
    const px = Math.max(
      4,
      Math.min(24, Math.floor(4000 / Math.max(p.width, p.height))),
    );
    const canvas = document.createElement("canvas");
    drawPattern(canvas, p, px, { grid: px >= 6 });
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${p.title.trim() || "pattern"}.png`;
    a.click();
  };

  const seeInstructions = () => {
    const el = instructionsRef.current;
    if (!el) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
    // Move keyboard and screen reader focus to the instructions too.
    el.focus({ preventScroll: true });
  };

  const yarnInputRef = useRef<HTMLInputElement>(null);

  const addColorFromPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-uploading the same file later
    if (!file || p.palette.length >= MAX_COLORS) return;

    try {
      const hex = await sampleImageColor(file);
      const baseName = file.name.replace(/\.[^.]+$/, "").trim();
      const name = baseName || `Color ${p.palette.length + 1}`;
      const nextIndex = p.palette.length + 1;

      setP((cur) => ({
        ...cur,
        palette: [...cur.palette, { name, hex }],
      }));
      setTool(nextIndex);
      setStatus(`Added ${name} (${hex}) from photo.`);
    } catch {
      setStatus("Couldn’t read that image.");
    }
  };

  return (
    <Flex direction="column" gap={{ base: "8", lg: "10" }}>
      <Grid
        gridTemplateColumns={{ base: "1fr", lg: "280px minmax(0, 1fr)" }}
        gap={{ base: "6", lg: "8" }}
        alignItems="start"
      >
        {/* ---------- Tools (left) ---------- */}
        <Flex direction="column" gap="6" order={{ base: 2, lg: 1 }} minW="0">
          <Box>
            <label htmlFor="title">
              <Text fontSize="sm" mb="1" opacity={0.7}>
                Pattern name
              </Text>
            </label>
            <Input
              unstyled
              id="title"
              value={p.title}
              onChange={(e) => setP({ ...p, title: e.target.value })}
              {...fieldProps}
            />
          </Box>

          <Flex gap="3">
            <DimInput
              id="width"
              label="Stitches wide"
              value={p.width}
              onCommit={(n) => changeDims(n, p.height)}
            />
            <DimInput
              id="height"
              label="Rows tall"
              value={p.height}
              onCommit={(n) => changeDims(p.width, n)}
            />
          </Flex>

          <Box>
            <Text fontSize="sm" mb="2" opacity={0.7}>
              Yarn colors
            </Text>
            <Flex
              gap="3"
              wrap="wrap"
              role="group"
              aria-label="Yarn color"
              align="center"
            >
              {p.palette.map((c, i) => (
                <Button
                  unstyled
                  key={i}
                  cursor="pointer"
                  aria-label={`${c.name}, ${c.hex}`}
                  aria-pressed={tool === i + 1}
                  boxSize="28px"
                  borderRadius="full"
                  bgColor={c.hex}
                  border="1px solid var(--line)"
                  outline={
                    tool === i + 1 ? "2px solid var(--foreground)" : "none"
                  }
                  outlineOffset="3px"
                  onClick={() => setTool(i + 1)}
                />
              ))}
              <Button
                unstyled
                aria-label="Add a color"
                {...textButton}
                fontSize="sm"
                onClick={addColor}
                disabled={p.palette.length >= MAX_COLORS}
              >
                Add
              </Button>
              <input
                ref={yarnInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={addColorFromPhoto}
                style={{ display: "none" }}
              />
              <Button
                unstyled
                aria-label="Add color from yarn photo"
                {...textButton}
                fontSize="sm"
                disabled={p.palette.length >= MAX_COLORS}
                onClick={() => yarnInputRef.current?.click()}
              >
                From photo
              </Button>
            </Flex>
            <Flex mt="8" gap="3" direction="column">
              <ColorPicker.Root
                value={parseColor(selected.hex)}
                size="md"
                onValueChange={(e) => updateColor({ hex: e.valueAsString })}
              >
                <ColorPicker.HiddenInput />
                <ColorPicker.Label>
                  {" "}
                  <Text fontWeight={400} fontSize="sm" mb="2" opacity={0.7}>
                    Edit color
                  </Text>
                </ColorPicker.Label>
                <ColorPicker.Control>
                  <ColorPicker.Input {...fieldProps} />
                  <ColorPicker.Trigger />
                </ColorPicker.Control>
                <Portal>
                  <ColorPicker.Positioner>
                    <ColorPicker.Content>
                      <ColorPicker.Area />
                      <HStack>
                        <ColorPicker.EyeDropper size="xs" variant="outline" />
                        <ColorPicker.Sliders />
                      </HStack>
                    </ColorPicker.Content>
                  </ColorPicker.Positioner>
                </Portal>
              </ColorPicker.Root>

              <Input
                unstyled
                aria-label="Yarn color name"
                value={selected.name}
                onChange={(e) => updateColor({ name: e.target.value })}
                {...fieldProps}
              />
            </Flex>
          </Box>

          <Flex gap="5" wrap="wrap">
            <Button
              unstyled
              {...textButton}
              onClick={undo}
              disabled={!past.length}
            >
              Undo
            </Button>
            <Button
              unstyled
              {...textButton}
              onClick={redo}
              disabled={!future.length}
            >
              Redo
            </Button>
            <Button
              unstyled
              {...textButton}
              onClick={() => {
                pushHistory();
                setP((cur) => ({
                  ...cur,
                  cells: Array(cur.width * cur.height).fill(0),
                }));
              }}
            >
              Clear
            </Button>
          </Flex>

          <Box>
            <Button
              unstyled
              {...textButton}
              onClick={fillEmpty}
              disabled={!unfilled}
              textAlign="left"
            >
              Fill empty squares with {selected.name}
              {unfilled ? ` (${unfilled})` : ""}
            </Button>
          </Box>

          <Flex gap="5" wrap="wrap">
            <Button unstyled {...textButton} onClick={save}>
              Save pattern
            </Button>
            <Button unstyled {...textButton} onClick={exportPng}>
              Download PNG
            </Button>
          </Flex>

          <Text
            fontSize="sm"
            role="status"
            aria-live="polite"
            minH="1.5em"
            color="var(--emphasis)"
          >
            {status}
          </Text>

          <Button
            unstyled
            {...textButton}
            display="inline-flex"
            alignItems="center"
            gap="2"
            alignSelf="flex-start"
            onClick={seeInstructions}
          >
            See instructions
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 6l5 5 5-5" />
            </svg>
          </Button>
        </Flex>

        {/* ---------- Grid (right) ---------- */}
        <Flex
          direction="column"
          order={{ base: 1, lg: 2 }}
          position={{ base: "static", lg: "sticky" }}
          top="4"
          h={{ base: "75dvh", lg: "calc(100dvh - 9rem)" }}
          minH="420px"
          minW="0"
          p={{ base: 2, lg: 3 }}
          borderRadius="22px"
          bgColor="var(--surface)"
          border="1px solid var(--line)"
        >
          <GridCanvas
            width={p.width}
            height={p.height}
            cells={p.cells}
            palette={p.palette}
            tool={tool}
            onCommit={commitCells}
          />
        </Flex>
      </Grid>

      <Box
        ref={instructionsRef}
        id="instructions"
        tabIndex={-1}
        scrollMarginTop="4"
        _focus={{ outline: "none" }}
      >
        <PatternInstructions pattern={p} />
      </Box>
    </Flex>
  );
}

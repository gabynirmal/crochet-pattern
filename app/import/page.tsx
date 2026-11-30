"use client";

import { Box, Button, Flex, Grid, Slider, Text, chakra } from "@chakra-ui/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { GridPreview } from "@/components/ui/GridPreview";
import Image from "next/image";
import {
  loadSource,
  quantizeSample,
  sampleGrid,
  type Source,
} from "@/lib/imagePattern";
import {
  MAX_COLORS,
  MAX_DIM,
  MIN_DIM,
  newId,
  type Pattern,
} from "@/lib/pattern";
import { savePattern } from "@/lib/storage";

const MIN_COLORS = 2;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

const textButton = {
  fontWeight: "medium",
  textDecoration: "underline",
  textDecorationColor: "var(--emphasis)",
  textDecorationThickness: "2px",
  textUnderlineOffset: "5px",
  transition: "color 0.2s ease",
  _hover: { color: "var(--emphasis)" },
  _focusVisible: { outline: "2px solid var(--emphasis)", outlineOffset: "4px" },
} as const;

function SliderField({
  id,
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <Box opacity={disabled ? 0.5 : 1}>
      <Flex justify="space-between" align="baseline" mb="1">
        <label htmlFor={id}>
          <Text fontSize="sm" opacity={0.7}>
            {label}
          </Text>
        </label>
        <Text fontSize="sm" fontWeight="medium">
          {value}
        </Text>
      </Flex>

      <Slider.Root
        id={id}
        min={min}
        max={max}
        step={1}
        value={[value]}
        disabled={disabled}
        onValueChange={(details) => onChange(details.value[0])}
        w="full"
      >
        <Slider.Control>
          <Slider.Track>
            <Slider.Range bg="var(--emphasis)" />
          </Slider.Track>
          <Slider.Thumb index={0} borderColor="var(--emphasis)" />
        </Slider.Control>
      </Slider.Root>
    </Box>
  );
}

export default function ImportPage() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [source, setSource] = useState<Source | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("Pattern from photo");
  const [width, setWidth] = useState(40);
  const [height, setHeight] = useState(30);
  const [locked, setLocked] = useState(true);
  const [colors, setColors] = useState(6);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Free the browser's copy of the photo when it's replaced or the page closes.
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const loaded = await loadSource(file);
      setSource(loaded.source);
      setUrl(loaded.url);
      setTitle(
        file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Pattern from photo",
      );
      setWidth(40);
      setLocked(true);
      setColors(6);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t open that image.");
    } finally {
      setBusy(false);
    }
  };

  // Grid size. When proportions are locked, the height follows the width, and
  // the width range shrinks so neither side can pass the 4–80 limits.
  const aspect = source ? source.width / source.height : 1;
  const lo = locked ? Math.max(MIN_DIM, Math.ceil(MIN_DIM * aspect)) : MIN_DIM;
  const hi = locked
    ? Math.max(lo, Math.min(MAX_DIM, Math.floor(MAX_DIM * aspect)))
    : MAX_DIM;
  const w = clamp(width, lo, hi);
  const h = locked
    ? clamp(Math.round(w / aspect), MIN_DIM, MAX_DIM)
    : clamp(height, MIN_DIM, MAX_DIM);

  // Sampling depends on the size; quantizing also depends on the color count.
  const sample = useMemo(
    () => (source ? sampleGrid(source, w, h) : null),
    [source, w, h],
  );
  const result = useMemo(
    () => (sample ? quantizeSample(sample, colors) : null),
    [sample, colors],
  );

  const toggleLock = (next: boolean) => {
    if (!next) setHeight(h); // keep the current height when unlocking
    setLocked(next);
  };

  const create = () => {
    if (!result) return;
    const pattern: Pattern = {
      id: newId(),
      title,
      width: w,
      height: h,
      palette: result.palette,
      cells: result.cells,
      updatedAt: Date.now(),
    };
    if (!savePattern(pattern)) {
      setError(
        "Couldn’t save: this device’s storage is full. Delete some saved patterns and try again.",
      );
      return;
    }
    router.push(`/create/${pattern.id}`);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    onFile(e.dataTransfer.files?.[0]);
  };

  return (
    <Container maxW="none" py={{ base: "4", md: "6" }}>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = ""; // allow choosing the same file again
        }}
      />

      <Grid
        gridTemplateColumns={{ base: "1fr", md: "280px minmax(0, 1fr)" }}
        gap={{ base: "6", md: "8" }}
        alignItems="start"
      >
        {/* ---------- Tools (left) ---------- */}
        <Flex direction="column" gap="6" order={{ base: 2, md: 1 }} minW="0">
          {source && url ? (
            <>
              <Flex gap="4" align="center">
                <Box
                  boxSize="72px"
                  borderRadius="12px"
                  border="1px solid var(--line)"
                  overflow="hidden"
                  flexShrink={0}
                >
                  <Image
                    src={url}
                    alt="Your photo"
                    width={72}
                    height={72}
                    unoptimized
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                </Box>
                <Button
                  unstyled
                  {...textButton}
                  fontSize="sm"
                  textAlign="left"
                  onClick={() => fileInput.current?.click()}
                >
                  Choose a different photo
                </Button>
              </Flex>

              <SliderField
                id="cols"
                label="Stitches wide"
                value={w}
                min={lo}
                max={hi}
                onChange={setWidth}
              />
              <SliderField
                id="rows"
                label="Rows tall"
                value={h}
                min={MIN_DIM}
                max={MAX_DIM}
                disabled={locked}
                onChange={setHeight}
              />
              <chakra.label
                display="flex"
                alignItems="center"
                gap="2"
                fontSize="sm"
                cursor="pointer"
              >
                <input
                  type="checkbox"
                  checked={locked}
                  onChange={(e) => toggleLock(e.target.checked)}
                />
                Keep the photo’s proportions
              </chakra.label>

              <SliderField
                id="colors"
                label="Yarn colors"
                value={colors}
                min={MIN_COLORS}
                max={MAX_COLORS}
                onChange={setColors}
              />

              {result && (
                <Box>
                  <Text fontSize="sm" mb="2" opacity={0.7}>
                    Colors in this pattern
                  </Text>
                  <chakra.ul
                    display="flex"
                    flexDirection="column"
                    listStyleType="none"
                    m="0"
                    p="0"
                    gap="2"
                  >
                    {result.palette.map((c, i) => (
                      <chakra.li
                        key={c.hex}
                        display="flex"
                        alignItems="center"
                        gap="3"
                        fontSize="sm"
                      >
                        <Box
                          boxSize="16px"
                          borderRadius="full"
                          bgColor={c.hex}
                          border="1px solid var(--line)"
                          flexShrink={0}
                        />
                        <Text>{c.name}</Text>
                        <Text ml="auto" opacity={0.7}>
                          {result.counts[i]}
                        </Text>
                      </chakra.li>
                    ))}
                  </chakra.ul>
                </Box>
              )}

              <Box>
                <Button
                  unstyled
                  onClick={create}
                  bgColor="var(--emphasis)"
                  color="var(--background)"
                  fontWeight="semibold"
                  px="6"
                  py="3"
                  borderRadius="full"
                  transition="opacity 0.2s ease"
                  _hover={{ opacity: 0.85 }}
                  _focusVisible={{
                    outline: "2px solid var(--emphasis)",
                    outlineOffset: "3px",
                  }}
                >
                  Create pattern
                </Button>
                <Text mt="3" fontSize="sm" opacity={0.7} maxW="30ch">
                  You can change any square afterwards in the editor.
                </Text>
              </Box>
            </>
          ) : (
            <Box>
              <Text fontSize="lg" fontWeight="semibold" color="var(--emphasis)">
                Start from a photo
              </Text>
              <Text mt="2" fontSize="sm" opacity={0.7}>
                Choose a photo, then pick the grid size and number of colors
                while you watch the preview. Photos with simple shapes and
                strong contrast work best.
              </Text>
              <Text mt="3" fontSize="sm" opacity={0.7}>
                Your photo stays in your browser. It isn’t uploaded anywhere.
              </Text>
            </Box>
          )}

          <Text fontSize="sm" role="alert" color="var(--emphasis)" minH="1.5em">
            {error}
          </Text>
        </Flex>

        {/* ---------- Preview (right) ---------- */}
        <Flex
          direction="column"
          order={{ base: 1, md: 2 }}
          position={{ base: "static", md: "sticky" }}
          top="4"
          h={{ base: "70dvh", md: "calc(100dvh - 9rem)" }}
          minH="380px"
          minW="0"
          p={{ base: 3, md: 4 }}
          borderRadius="22px"
          bgColor="var(--surface)"
          border={
            dragging ? "2px dashed var(--emphasis)" : "1px solid var(--line)"
          }
          onDragOver={(e: React.DragEvent) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          {source && result ? (
            <>
              <Text fontSize="sm" opacity={0.7} mb="3" flexShrink={0}>
                {w} × {h} · {(w * h).toLocaleString()} stitches ·{" "}
                {result.palette.length}{" "}
                {result.palette.length === 1 ? "color" : "colors"}
              </Text>
              <Box flex="1" minH="0">
                <GridPreview
                  width={w}
                  height={h}
                  cells={result.cells}
                  palette={result.palette}
                  label={`Preview of your photo as a ${w} by ${h} crochet pattern`}
                />
              </Box>
            </>
          ) : (
            <Flex
              flex="1"
              align="center"
              justify="center"
              textAlign="center"
              p="4"
            >
              <Box>
                <Button
                  unstyled
                  {...textButton}
                  fontSize="xl"
                  disabled={busy}
                  cursor={busy ? "not-allowed" : "pointer"}
                  onClick={() => fileInput.current?.click()}
                >
                  {busy ? "Reading photo…" : "Choose a photo"}
                </Button>
                <Text mt="3" opacity={0.7}>
                  or drop one here
                </Text>
                <Text mt="1" fontSize="sm" opacity={0.7}>
                  JPG, PNG or WebP
                </Text>
              </Box>
            </Flex>
          )}
        </Flex>
      </Grid>
    </Container>
  );
}

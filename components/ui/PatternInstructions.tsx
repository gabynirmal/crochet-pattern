"use client";

import { Box, Button, Checkbox, Flex, Text, chakra } from "@chakra-ui/react";
import { useMemo, useState, useDeferredValue } from "react";
import {
  buildInstructions,
  describeRuns,
  instructionsText,
  type Pattern,
} from "@/lib/pattern";

const textButton = {
  fontWeight: "medium",
  textDecoration: "underline",
  textDecorationColor: "var(--emphasis)",
  textDecorationThickness: "2px",
  textUnderlineOffset: "5px",
  _hover: { color: "var(--emphasis)" },
  _focusVisible: { outline: "2px solid var(--emphasis)", outlineOffset: "4px" },
} as const;

export function PatternInstructions({
  pattern,
  leftHanded = false,
}: {
  pattern: Pattern;
  leftHanded?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [completedRows, setCompletedRows] = useState<Record<number, boolean>>(
    {},
  );
  const shown = useDeferredValue(pattern);
  const rows = useMemo(
    () => buildInstructions(shown, leftHanded),
    [shown, leftHanded],
  );

  const toggleRow = (rowNum: number, checked: boolean) => {
    setCompletedRows((prev) => ({ ...prev, [rowNum]: checked }));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        instructionsText(pattern, leftHanded),
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <Flex direction="column" gap="8">
      <Box>
        <Flex justify="space-between" align="baseline" gap="4" mb="2">
          <Text fontWeight="semibold" color="var(--emphasis)">
            Row-by-row instructions
          </Text>
          <Button unstyled {...textButton} fontSize="sm" onClick={copy}>
            {copied ? "Copied" : "Copy as text"}
          </Button>
        </Flex>
        <Text fontSize="sm" opacity={0.7} mb="4" maxW="60ch">
          Row 1 is the bottom row of the chart. Each square is one stitch. Rows
          alternate direction for flat, back-and-forth work.
        </Text>
        <chakra.ol
          listStyleType="none"
          m="0"
          p="0"
          maxH="680px"
          overflowY="auto"
          border="1px solid var(--line)"
          borderRadius="14px"
          bgColor="var(--surface)"
        >
          {rows.map((r) => {
            const done = Boolean(completedRows[r.row]);
            return (
              <Flex key={r.row} gap="4" px="4" py="3">
                <Checkbox.Root
                  checked={done}
                  onCheckedChange={(e) => toggleRow(r.row, Boolean(e.checked))}
                >
                  <Checkbox.HiddenInput />
                  <Checkbox.Control
                    bg={done ? "var(--emphasis)" : ""}
                    borderColor={done ? "var(--background)" : ""}
                    borderRadius="sm"
                  />
                </Checkbox.Root>
                <chakra.li
                  borderBottom="1px solid var(--line)"
                  _last={{ borderBottom: "none" }}
                  opacity={done ? 0.5 : 1}
                  textDecoration={done ? "line-through" : "none"}
                >
                  <Text fontWeight="medium">
                    Row {r.row}{" "}
                    <chakra.span
                      fontWeight="normal"
                      opacity={0.6}
                      fontSize="sm"
                    >
                      ({r.direction})
                    </chakra.span>
                  </Text>
                  <Text fontSize="sm">{describeRuns(shown, r.runs)}</Text>
                </chakra.li>
              </Flex>
            );
          })}
        </chakra.ol>
      </Box>
    </Flex>
  );
}

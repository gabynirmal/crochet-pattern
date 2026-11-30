"use client";

import { Box, Button, Flex, Grid, Heading, Text } from "@chakra-ui/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Container } from "@/components/ui/Container";
import { PatternThumb } from "@/components/ui/PatternThumb";
import { StartPatternLink } from "@/components/ui/StartPatternLink";
import type { Pattern } from "@/lib/pattern";
import { deletePattern, listPatterns } from "@/lib/storage";

export default function MyPatterns() {
  const [items, setItems] = useState<Pattern[] | null>(null);
  useEffect(() => {
    // Load browser-only storage after hydration to keep server and client markup aligned.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(listPatterns());
  }, []);

  const remove = (p: Pattern) => {
    if (!confirm(`Delete “${p.title}”? This can’t be undone.`)) return;
    deletePattern(p.id);
    setItems(listPatterns());
  };

  return (
    <Container py={{ base: "6", md: "10" }}>
      <Heading
        as="h1"
        color="var(--emphasis)"
        fontWeight="semibold"
        fontSize={{ base: "3xl", md: "4xl" }}
      >
        My patterns
      </Heading>

      {items === null ? null : items.length === 0 ? (
        <Text mt="6">
          You haven’t saved a pattern yet.{" "}
          <StartPatternLink>Start your first pattern</StartPatternLink>
        </Text>
      ) : (
        <Grid
          mt="8"
          gap="6"
          gridTemplateColumns="repeat(auto-fill, minmax(180px, 1fr))"
        >
          {items.map((p) => (
            <Box
              key={p.id}
              p="3"
              borderRadius="18px"
              bgColor="var(--surface)"
              border="1px solid var(--line)"
            >
              <Link href={`/create/${p.id}`} aria-label={`Edit ${p.title}`}>
                <PatternThumb pattern={p} />
              </Link>
              <Text mt="3" fontWeight="medium" lineClamp={1}>
                {p.title}
              </Text>
              <Text fontSize="sm" opacity={0.7}>
                {p.width} × {p.height} ·{" "}
                {new Date(p.updatedAt).toLocaleDateString()}
              </Text>
              <Flex mt="2" gap="4" fontSize="sm">
                <Link className="text-link" href={`/create/${p.id}`}>
                  Edit
                </Link>
                <Button
                  unstyled
                  fontWeight="medium"
                  textDecoration="underline"
                  textUnderlineOffset="5px"
                  textDecorationThickness="2px"
                  _hover={{ color: "var(--emphasis)" }}
                  onClick={() => remove(p)}
                >
                  Delete
                </Button>
              </Flex>
            </Box>
          ))}
        </Grid>
      )}
    </Container>
  );
}

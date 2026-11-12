import { Box, Grid, Heading, Text } from "@chakra-ui/react";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import PatternGrid from "@/components/ui/PatternGrid";
import { StartPatternLink } from "@/components/ui/StartPatternLink";

export default function Home() {
  return (
    <Container py={{ base: "8", md: "16" }}>
      <Grid
        gridTemplateColumns={{ base: "1fr", md: "1.1fr 0.9fr" }}
        gap={{ base: "10", md: "16" }}
        alignItems="center"
      >
        <Box>
          <Heading
            as="h1"
            color="var(--emphasis)"
            fontWeight="semibold"
            fontSize={{ base: "4xl", md: "6xl" }}
            lineHeight="1.05"
            letterSpacing="-0.02em"
          >
            Design crochet patterns on a grid.
          </Heading>
          <Text mt="6" fontSize={{ base: "lg", md: "xl" }} maxW="34ch">
            Chart your colors one stitch per square and get row-by-row
            instructions
          </Text>
          <Text mt="6">
            <StartPatternLink>Start a pattern</StartPatternLink>
            <Box as="span" mx="4" opacity={0.5}>
              or
            </Box>
            <Link className="text-link" href="/patterns">
              Open my patterns
            </Link>
          </Text>
        </Box>

        <PatternGrid />
      </Grid>
    </Container>
  );
}

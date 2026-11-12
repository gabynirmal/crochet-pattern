"use client";

import {
  ChakraProvider,
  createSystem,
  defaultConfig,
  defineConfig,
} from "@chakra-ui/react";
import { ThemeProvider } from "next-themes";
import { NewPatternProvider } from "./NewPatternDialog";

// Colors live in globals.css, not in Chakra tokens. We only point Chakra's
// font tokens at the same variable so <Text>/<Heading> match the body.
const system = createSystem(
  defaultConfig,
  defineConfig({
    theme: {
      tokens: {
        fonts: {
          body: { value: "var(--font-sans)" },
          heading: { value: "var(--font-sans)" },
        },
      },
    },
  }),
);

export function Provider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      disableTransitionOnChange
    >
      <ChakraProvider value={system}>
        <NewPatternProvider>{children}</NewPatternProvider>
      </ChakraProvider>
    </ThemeProvider>
  );
}

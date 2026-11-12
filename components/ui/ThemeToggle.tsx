"use client";

import { Box } from "@chakra-ui/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Render a same-size placeholder until mounted to avoid hydration mismatch.
  const isDark = mounted && resolvedTheme === "dark";
  const label = isDark ? "Light mode" : "Dark mode";

  return (
    <Box
      as="button"
      fontSize="sm"
      minW="5.5rem"
      textAlign="right"
      color="var(--foreground)"
      transition="color 0.2s ease"
      _hover={{ color: "var(--nav-hover)" }}
      _focusVisible={{
        outline: "2px solid var(--emphasis)",
        outlineOffset: "4px",
      }}
      aria-label={
        mounted ? `Switch to ${label.toLowerCase()}` : "Toggle color mode"
      }
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {mounted ? label : "\u00A0"}
    </Box>
  );
}

"use client";

import { Button } from "@chakra-ui/react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  // Render a same-size placeholder until mounted to avoid hydration mismatch.
  const isDark = mounted && resolvedTheme === "dark";
  const label = isDark ? "Light mode" : "Dark mode";

  return (
    <Button
      unstyled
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
    </Button>
  );
}

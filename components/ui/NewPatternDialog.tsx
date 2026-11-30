"use client";

import { Box, Button, Flex, Text, chakra } from "@chakra-ui/react";
import Link from "next/link";

const OptionLink = chakra(Link);
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const Ctx = createContext<{ open: () => void }>({ open: () => {} });

// Anything can call open() to show the "new pattern" popup.
export const useNewPattern = () => useContext(Ctx);

// Lets Cmd/Ctrl/Shift-click still open links normally (new tab, etc).
export const isPlainClick = (e: React.MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

function Option({
  href,
  title,
  text,
  icon,
  onClick,
}: {
  href: string;
  title: string;
  text: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <OptionLink
      href={href}
      onClick={onClick}
      flex="1"
      display="flex"
      flexDirection="column"
      gap="2"
      p="5"
      borderRadius="18px"
      border="1px solid var(--line)"
      bgColor="var(--surface)"
      transition="border-color 0.2s ease"
      _hover={{ borderColor: "var(--emphasis)" }}
      _focusVisible={{
        outline: "2px solid var(--emphasis)",
        outlineOffset: "3px",
      }}
    >
      <Box color="var(--emphasis)">{icon}</Box>
      <Text fontWeight="semibold" mt="1">
        {title}
      </Text>
      <Text fontSize="sm" opacity={0.7}>
        {text}
      </Text>
    </OptionLink>
  );
}

const iconProps = {
  width: 28,
  height: 28,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function NewPatternProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ open }), [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (isOpen && !d.open) d.showModal();
    if (!isOpen && d.open) d.close();
  }, [isOpen]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <dialog
        ref={ref}
        className="choice-dialog"
        aria-labelledby="new-pattern-title"
        onClose={close} // also fires when Escape is pressed
        onClick={(e) => {
          // A click on the dimmed backdrop lands on the dialog itself.
          if (e.target === ref.current) close();
        }}
      >
        <Box p={{ base: 5, md: 6 }}>
          <Flex justify="space-between" align="center" mb="5">
            <Text
              id="new-pattern-title"
              fontSize="xl"
              fontWeight="semibold"
              color="var(--emphasis)"
            >
              How do you want to start?
            </Text>
            <Button
              unstyled
              aria-label="Close"
              onClick={close}
              boxSize="32px"
              borderRadius="full"
              fontSize="xl"
              lineHeight="1"
              _hover={{ bgColor: "var(--surface)" }}
              _focusVisible={{
                outline: "2px solid var(--emphasis)",
                outlineOffset: "2px",
              }}
            >
              ×
            </Button>
          </Flex>

          <Flex direction={{ base: "column", sm: "row" }} gap="4">
            <Option
              href="/create"
              onClick={close}
              title="Start from scratch"
              text="Draw on a blank grid, square by square."
              icon={
                <svg {...iconProps}>
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
              }
            />
            <Option
              href="/import"
              onClick={close}
              title="Upload an image"
              text="Turn a photo into a pattern. You’ll preview it and adjust the size first."
              icon={
                <svg {...iconProps}>
                  <rect x="3" y="4" width="18" height="16" rx="2.5" />
                  <circle cx="9" cy="10" r="1.6" />
                  <path d="M21 16l-5-5-8 9" />
                </svg>
              }
            />
          </Flex>
        </Box>
      </dialog>
    </Ctx.Provider>
  );
}

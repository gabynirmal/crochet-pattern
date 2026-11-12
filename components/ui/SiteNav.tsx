"use client";

import { Box, Flex } from "@chakra-ui/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { site } from "@/lib/site";
import { Container } from "./Container";
import { isPlainClick, useNewPattern } from "./NewPatternDialog";
import { ThemeToggle } from "./ThemeToggle";

// Pages that belong under the "Create" menu item.
const CREATE_PATHS = ["/create", "/import"];

export function SiteNav() {
  const pathname = usePathname();
  const { open } = useNewPattern();
  // Editor-style pages run full width, so the nav should too.
  const wide = CREATE_PATHS.some((p) => pathname.startsWith(p));

  return (
    <Box as="header" py="6">
      <Container maxW={wide ? "none" : "var(--page-max)"}>
        <Flex
          as="nav"
          aria-label="Main"
          align="center"
          justify="space-between"
          gap="6"
          wrap="wrap"
        >
          <Link href="/" style={{ fontWeight: 600, color: "var(--emphasis)" }}>
            {site.name}
          </Link>

          <Flex
            as="ul"
            listStyleType="none"
            m="0"
            p="0"
            gap={{ base: "4", md: "7" }}
            wrap="wrap"
          >
            {site.nav.map((item) => {
              const isCreate = item.href === "/create";
              const active = isCreate
                ? CREATE_PATHS.some((p) => pathname.startsWith(p))
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Box
                    as={Link}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-haspopup={isCreate ? "dialog" : undefined}
                    onClick={
                      isCreate
                        ? (e: React.MouseEvent) => {
                            if (!isPlainClick(e)) return;
                            e.preventDefault();
                            open();
                          }
                        : undefined
                    }
                    fontSize="md"
                    textDecoration={active ? "underline" : "none"}
                    textDecorationColor="var(--emphasis)"
                    textDecorationThickness="2px"
                    textUnderlineOffset="6px"
                    transition="color 0.2s ease"
                    _hover={{ color: "var(--nav-hover)" }}
                    _focusVisible={{
                      outline: "2px solid var(--emphasis)",
                      outlineOffset: "4px",
                    }}
                  >
                    {item.label}
                  </Box>
                </li>
              );
            })}
          </Flex>

          <ThemeToggle />
        </Flex>
      </Container>
    </Box>
  );
}

"use client";

import { chakra } from "@chakra-ui/react";
import Link from "next/link";

const NavLink = chakra(Link);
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
    <chakra.header py="6">
      <Container maxW={wide ? "none" : "var(--page-max)"}>
        <chakra.nav
          aria-label="Main"
          display="flex"
          alignItems="center"
          justifyContent="space-between"
          gap="6"
          flexWrap="wrap"
        >
          <Link href="/" style={{ fontWeight: 600, color: "var(--emphasis)" }}>
            {site.name}
          </Link>

          <chakra.ul
            display="flex"
            listStyleType="none"
            m="0"
            p="0"
            gap={{ base: "4", md: "7" }}
            flexWrap="wrap"
          >
            {site.nav.map((item) => {
              const isCreate = item.href === "/create";
              const active = isCreate
                ? CREATE_PATHS.some((p) => pathname.startsWith(p))
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <NavLink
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
                  </NavLink>
                </li>
              );
            })}
          </chakra.ul>

          <ThemeToggle />
        </chakra.nav>
      </Container>
    </chakra.header>
  );
}

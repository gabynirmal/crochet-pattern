// Single source of truth for site-wide content. Edit here, not in components.
export const site = {
  name: "crochet-pattern",
  tagline:
    "Chart your colors one stitch per square, then get row-by-row instructions and a yarn count.",
  email: "hello@example.com",
  nav: [
    { label: "Create", href: "/create" },
    { label: "My patterns", href: "/patterns" },
  ],
} as const;

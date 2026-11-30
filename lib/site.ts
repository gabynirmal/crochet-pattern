// Single source of truth for site-wide content. Edit here, not in components.
export const site = {
  name: "Yarn Lab",
  tagline:
    "Chart your colors one stitch per square, then get row-by-row instructions and a yarn count.",
  email: "gabynirmal@icloud.com",
  nav: [
    { label: "Create", href: "/create" },
    { label: "My patterns", href: "/patterns" },
  ],
} as const;

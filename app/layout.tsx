import type { Metadata } from "next";
import { Provider } from "@/components/ui/provider";
import { SiteNav } from "@/components/ui/SiteNav";
import { site } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.tagline,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning is required by next-themes (it sets the class
    // on <html> before React hydrates).
    <html lang="en" suppressHydrationWarning>
      <body
        style={{
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Provider>
          <SiteNav />
          <main style={{ flex: 1 }}>{children}</main>
        </Provider>
      </body>
    </html>
  );
}

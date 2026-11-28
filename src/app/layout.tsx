import type { Metadata, Viewport } from "next";
// Fonts are bundled with the app (no request to Google at runtime).
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FAIR HAUL — what truck drivers really take home", template: "%s · FAIR HAUL" },
  description:
    "Real pay from verified truck driver settlement statements. See which carriers actually pay, nationwide and by state.",
};

export const viewport: Viewport = { themeColor: "#0F1115", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-page text-fg antialiased">{children}</body>
    </html>
  );
}

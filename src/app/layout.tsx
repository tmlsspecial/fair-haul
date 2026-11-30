import type { Metadata, Viewport } from "next";
// Fonts are bundled with the app (no request to Google at runtime).
import "@fontsource-variable/hanken-grotesk";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";
import "./globals.css";
import { VisitTracker } from "@/components/visit-tracker";

export const metadata: Metadata = {
  title: { default: "FAIR HAUL — what truck drivers really take home", template: "%s · FAIR HAUL" },
  description:
    "Real pay from verified truck driver settlement statements. See which carriers actually pay, nationwide and by state.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0d0c" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-page text-fg antialiased">
        {children}
        {/* Counts visits on our own server: no cookie, no outside service. See components/visit-tracker.tsx. */}
        <VisitTracker />
      </body>
    </html>
  );
}

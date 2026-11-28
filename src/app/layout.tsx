import type { Metadata, Viewport } from "next";
// Fonts are bundled with the app (no request to Google at runtime).
// All four looks' fonts load while the look is being chosen; unused ones get removed after.
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/inter-tight";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource-variable/overpass";
import "./globals.css";
import { LookSwitcher } from "@/components/look-switcher";

export const metadata: Metadata = {
  title: { default: "FAIR HAUL — what truck drivers really take home", template: "%s · FAIR HAUL" },
  description:
    "Real pay from verified truck driver settlement statements. See which carriers actually pay, nationwide and by state.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const LOOKS = ["road", "night", "editorial", "interstate"] as const;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const fallback = LOOKS.includes(process.env.FAIRHAUL_LOOK as (typeof LOOKS)[number]) ? (process.env.FAIRHAUL_LOOK as string) : "road";
  const switcher = process.env.LOOK_SWITCHER === "1";
  return (
    <html lang="en" data-look={fallback} suppressHydrationWarning>
      <head>
        {switcher ? (
          // Preview only: apply a saved or ?look= choice before the first paint, so there is no flash.
          <script
            dangerouslySetInnerHTML={{
              __html: `try{var p=new URLSearchParams(location.search).get('look');var l=p||localStorage.getItem('fh-look');if(${JSON.stringify(LOOKS)}.indexOf(l)>-1){document.documentElement.dataset.look=l;localStorage.setItem('fh-look',l)}}catch(e){}`,
            }}
          />
        ) : null}
      </head>
      <body className="min-h-dvh bg-page text-fg antialiased">
        {children}
        {switcher ? <LookSwitcher looks={[...LOOKS]} /> : null}
      </body>
    </html>
  );
}

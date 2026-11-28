"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { MenuIcon } from "./icons";

/**
 * Phone menu. It is a native <details>, so it opens even before the script loads.
 * The script only closes it: after a link is tapped (in-page links like "How it works" used to
 * leave it hanging open over the page), on a tap outside it, and on Escape.
 */
export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onDown = (e: PointerEvent) => {
      if (el.open && !el.contains(e.target as Node)) el.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && el.open) {
        el.open = false;
        el.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="relative md:hidden">
      <summary
        className="-ml-2 flex h-11 w-11 list-none items-center justify-center rounded-xl text-fg hover:bg-card-2 [&::-webkit-details-marker]:hidden"
        aria-label="Menu"
      >
        <MenuIcon size={22} />
      </summary>
      <nav aria-label="Main" className="card absolute left-0 top-[52px] flex w-60 flex-col p-2">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => {
              if (ref.current) ref.current.open = false;
            }}
            className="rounded-xl px-3.5 py-3 text-[16px] font-medium !text-fg no-underline hover:bg-card-2"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}

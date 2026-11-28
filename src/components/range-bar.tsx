"use client";

import { useRef } from "react";
import { formatUsd } from "@/lib/stats";
import { gsap, useGSAP } from "./gsap";

/** Where the driver lands against the middle 80% of drivers like them. Values in dollars. */
export function RangeBar({ low, high, median, you }: { low: number; high: number; median: number; you: number }) {
  const min = Math.min(low, you) - 50;
  const max = Math.max(high, you) + 50;
  const pos = (v: number) => `${(((v - min) / (max - min)) * 100).toFixed(1)}%`;
  const ref = useRef<HTMLDivElement>(null);
  // The "You" marker travels from the median to where this driver landed (explanation, once per result).
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-you]", { left: pos(median), duration: 0.9, delay: 0.35, ease: "power3.out" });
        gsap.from("[data-band]", { scaleX: 0, transformOrigin: "50% 50%", duration: 0.6, ease: "power3.out" });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <div ref={ref}>
      <div
        className="relative h-14"
        role="img"
        aria-label={`You took home ${formatUsd(you)}. Most drivers like you took home between ${formatUsd(low)} and ${formatUsd(high)}, with a median of ${formatUsd(median)}.`}
      >
        <div className="absolute left-0 right-0 top-6 h-2.5 rounded-full bg-line" />
        <div data-band className="absolute top-6 h-2.5 rounded-full bg-mist" style={{ left: pos(low), width: `calc(${pos(high)} - ${pos(low)})` }} />
        <div className="absolute top-[18px] h-[22px] w-0.5 bg-muted" style={{ left: pos(median) }} />
        <div className="absolute top-[42px] -translate-x-1/2 whitespace-nowrap text-[12.5px] text-muted" style={{ left: pos(median) }}>
          Median {formatUsd(median)}
        </div>
        <div data-you className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[13px] font-bold text-fg" style={{ left: pos(you) }}>
          You
        </div>
        <div data-you className="absolute top-[19px] h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-card bg-fg" style={{ left: pos(you) }} />
      </div>
      <div className="mt-1 text-[13px] text-muted">
        Middle 80% of drivers: {formatUsd(low)} – {formatUsd(high)}
      </div>
    </div>
  );
}

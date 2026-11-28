"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "./gsap";

/** Side-view semi (day cab + 53' dry van), drawn in the current look's colors so it fits any palette. */
export function TruckSvg({
  className,
  trailerText = true,
  dark = false,
  onSign = false,
}: {
  className?: string;
  trailerText?: boolean;
  dark?: boolean;
  onSign?: boolean;
}) {
  // dark = drawn on an ink-colored surface, so the truck takes the background color.
  // onSign = drawn on a green sign (a button): off-white outline truck, nothing dark on the green.
  const body = onSign ? "var(--on-accent)" : dark ? "var(--bg)" : "var(--ink)";
  const trailer = onSign
    ? "color-mix(in oklab, var(--on-accent) 16%, var(--accent))"
    : dark
      ? "color-mix(in oklab, var(--bg) 14%, var(--ink))"
      : "var(--card)";
  const hub = onSign ? "var(--accent)" : dark ? "var(--ink)" : "var(--bg)";
  const glass = onSign ? "color-mix(in oklab, var(--accent) 70%, var(--on-accent))" : "color-mix(in oklab, var(--ink) 30%, var(--bg))";
  const accent = onSign ? "var(--on-accent)" : "var(--accent)";
  return (
    <svg viewBox="0 0 212 62" className={className} aria-hidden="true">
      {/* trailer */}
      <rect x="2" y="4" width="138" height="42" rx="3" strokeWidth="2.5" style={{ fill: trailer, stroke: body }} />
      {trailerText ? (
        <g transform="translate(22 15)">
          <path d="M0 0h4.2v16H0z M0 0h9.5v3.6H0z M11.8 0H16v16h-4.2z" transform="scale(1.05)" style={{ fill: body }} />
          <path d="M4.2 6.4h7.6v3.6H4.2z" transform="scale(1.05)" style={{ fill: accent }} />
          <text x="24" y="13.5" fontWeight="800" fontSize="13" letterSpacing="1" style={{ fill: body, fontFamily: "var(--font-display)" }}>
            FAIR HAUL
          </text>
        </g>
      ) : null}
      <rect x="2" y="44" width="138" height="4" style={{ fill: body }} />
      {/* cab: conventional hood, day cab, exhaust stack */}
      <rect x="160" y="1" width="3.2" height="16" rx="1.2" style={{ fill: body }} />
      <path d="M146 48V14c0-2.2 1.8-4 4-4h20c1.6 0 3 .9 3.7 2.4L180 26h18c3.4 0 6.4 2.2 7.4 5.4L208 40v8z" style={{ fill: body }} />
      <path d="M164 14h5.2c.8 0 1.5.5 1.8 1.2l4.4 9.8H164z" style={{ fill: glass }} />
      <rect x="140" y="40" width="8" height="5" style={{ fill: body }} />
      {/* marker / tail lights */}
      <rect x="205" y="36" width="3" height="3" rx="1" style={{ fill: accent }} />
      <rect x="0" y="40" width="3" height="4" rx="1" style={{ fill: accent }} />
      {/* wheels */}
      {[30, 48, 112, 130, 160, 194].map((cx) => (
        <g key={cx} data-wheel data-cx={cx}>
          <circle cx={cx} cy="53" r="8" style={{ fill: body }} />
          <circle cx={cx} cy="53" r="3.2" style={{ fill: hub }} />
          <path d={`M${cx} 46.5v3`} strokeWidth="1.6" style={{ stroke: hub }} />
        </g>
      ))}
    </svg>
  );
}

/**
 * Loading state for the slow waits (AI reading a statement or a CDL).
 * Purpose: feedback during a multi-second wait. Pure CSS; under reduced motion the truck parks.
 */
export function TruckLoader({ label }: { label: string }) {
  // Sits inside a green sign button. The truck is 104px wide (30px tall), so the road needs 40px
  // of height to show all of it; at 34px the top of the trailer was cut off.
  return (
    <span className="truck-loader flex w-full flex-col items-center gap-1" role="status" aria-live="polite">
      <span className="relative block h-10 w-full max-w-[260px] overflow-hidden">
        <span className="truck-bob absolute bottom-[6px] left-1/2 block w-[104px] -translate-x-1/2">
          <TruckSvg className="truck-spin h-auto w-full" trailerText={false} onSign />
        </span>
        <span className="road-dashes absolute inset-x-0 bottom-[2px] block h-[2px]" />
      </span>
      <span className="text-[15px] font-bold leading-tight">{label}</span>
    </span>
  );
}

/**
 * "How it works" highway: a truck drives across as the section scrolls past, lighting the road behind it.
 * Purpose: explanation (progress through the steps), marketing page only. Scroll-scrubbed, so it never runs on its own.
 */
export function HighwayScroll({ light = false }: { light?: boolean } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const truck = ref.current!.querySelector("[data-truck]") as HTMLElement;
        const lit = ref.current!.querySelector("[data-lit]") as HTMLElement;
        const wheels = ref.current!.querySelectorAll("[data-wheel]");
        const travel = () => ref.current!.clientWidth - truck.clientWidth;
        const tl = gsap.timeline({
          scrollTrigger: { trigger: ref.current!.parentElement, start: "top 75%", end: "bottom 60%", scrub: 0.6, invalidateOnRefresh: true },
        });
        tl.fromTo(truck, { x: 0 }, { x: travel, ease: "none" }, 0)
          .fromTo(lit, { scaleX: 0 }, { scaleX: 1, ease: "none" }, 0)
          .to(wheels, { rotation: 1440, svgOrigin: (_i: number, el: Element) => `${el.getAttribute("data-cx")} 53`, ease: "none" }, 0);
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(ref.current!.querySelector("[data-lit]"), { scaleX: 1 });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className="relative h-[70px] w-full" aria-hidden="true">
      <div data-truck className="absolute bottom-[3px] left-0 w-[150px] sm:w-[190px]">
        <TruckSvg className="h-auto w-full" dark={!light} />
      </div>
      <div className={`absolute inset-x-0 bottom-0 h-[6px] rounded-full ${light ? "bg-line" : "bg-inv/10"}`}>
        <div className="road-dashes-static absolute inset-x-2 top-1/2 h-[2px] -translate-y-1/2 opacity-70" />
        <div data-lit className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-coral" style={{ transform: "scaleX(0)" }} />
      </div>
    </div>
  );
}

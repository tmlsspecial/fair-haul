"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "./gsap";

/**
 * Hero explainer: an example settlement gets read line by line, the take-home is pulled out,
 * and it's placed against drivers like you. Purpose: explanation (marketing only).
 * Clearly labeled as an example; none of these numbers are FAIR HAUL data.
 * Pauses off-screen; reduced motion shows the finished state with no movement.
 */
const ROWS: [string, string, "earn" | "ded"][] = [
  ["Line haul · 2,600 mi × $0.62", "$1,612.00", "earn"],
  ["Detention", "$75.00", "earn"],
  ["Stop pay", "$40.00", "earn"],
  ["Taxes & FICA", "−$277.00", "ded"],
  ["Health insurance", "−$62.00", "ded"],
];

export function SettlementDemo({ onStage }: { onStage?: (stage: 0 | 1 | 2) => void } = {}) {
  const root = useRef<HTMLDivElement>(null);
  const stageCb = useRef(onStage);
  stageCb.current = onStage;
  const emit = (n: 0 | 1 | 2) => () => stageCb.current?.(n);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const amount = q("[data-amount]")[0] as HTMLElement;
        const counter = { v: 0 };
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.4, defaults: { ease: "power3.out" } });

        tl.set(q("[data-row]"), { backgroundColor: "rgba(159,180,204,0)" })
          .set(q("[data-tick]"), { opacity: 0, scale: 0.6 })
          .set(q("[data-result]"), { opacity: 0.35 })
          .set(q("[data-you]"), { left: "8%" })
          .set(q("[data-stamp]"), { opacity: 0, scale: 0.9, rotate: -6 })
          .set(q("[data-scan]"), { top: "0%", opacity: 0 })
          .set(counter, { v: 0 })
          .call(() => {
            amount.textContent = "$0";
          })
          .call(emit(0))
          .fromTo(q("[data-doc]"), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6 })
          // Scan line sweeps down the statement.
          .to(q("[data-scan]"), { opacity: 1, duration: 0.15 }, "+=0.1")
          .call(emit(1), undefined, "<")
          .to(q("[data-scan]"), { top: "100%", duration: 1.6, ease: "none" }, "<");

        // Each row lights up as the scan passes it.
        q("[data-row]").forEach((row: Element, i: number) => {
          const at = 0.95 + i * 0.28;
          tl.to(row, { backgroundColor: "rgba(159,180,204,0.28)", duration: 0.15 }, at)
            .to(row, { backgroundColor: "rgba(159,180,204,0)", duration: 0.5 }, at + 0.2)
            .to(row.querySelector("[data-tick]"), { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)" }, at + 0.05);
        });

        tl.to(q("[data-scan]"), { opacity: 0, duration: 0.2 })
          // Result card rises, number counts up, marker slides to its spot.
          .call(emit(2))
          .to(q("[data-result]"), { opacity: 1, duration: 0.4 }, "<")
          .to(
            counter,
            {
              v: 1388,
              duration: 1.1,
              ease: "power2.out",
              onUpdate: () => {
                amount.textContent = "$" + Math.round(counter.v).toLocaleString("en-US");
              },
            },
            "<0.1",
          )
          .to(q("[data-you]"), { left: "34%", duration: 1.1, ease: "power3.out" }, "<")
          .to(q("[data-stamp]"), { opacity: 1, scale: 1, rotate: -6, duration: 0.35, ease: "back.out(2.2)" }, "-=0.3")
          .to({}, { duration: 2.6 })
          .to(q("[data-doc]"), { opacity: 0, y: -8, duration: 0.4, ease: "power2.out" })
          .to(q("[data-result]"), { opacity: 0.35, duration: 0.4 }, "<");

        // Only run while it's on screen.
        const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tl.play() : tl.pause()));
        if (root.current) io.observe(root.current);
        return () => io.disconnect();
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="flex flex-col gap-3" aria-label="Example: a settlement statement being read. Take-home $1,388 for the week." role="img">
      <div data-doc className="relative overflow-hidden rounded-2xl bg-[#f7f5f0] p-4 text-ink shadow-[0_20px_40px_-20px_rgb(0_0_0/0.6)]">
        <div className="flex items-center justify-between border-b border-dashed border-[#d9d4c7] pb-2.5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7a7466]">Driver settlement · Week 47</div>
            <div className="mt-0.5 text-[13px] font-semibold">Example Freight Co.</div>
          </div>
          <span className="rounded-full border border-[#d9d4c7] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#7a7466]">Example</span>
        </div>
        <ul className="mt-2 flex flex-col">
          {ROWS.map(([label, amt, kind]) => (
            <li key={label} data-row className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-[5px] text-[12.5px]">
              <span className="flex min-w-0 items-center gap-2">
                <span data-tick className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-good text-white">
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                </span>
                <span className="truncate text-[#3b3830]">{label}</span>
              </span>
              <span className={`font-mono tabular-nums ${kind === "ded" ? "text-[#9c3732]" : "text-[#3b3830]"}`}>{amt}</span>
            </li>
          ))}
        </ul>
        <div className="mt-1.5 flex items-center justify-between border-t border-[#d9d4c7] pt-2 text-[13px] font-semibold">
          <span>Net pay</span>
          <span className="font-mono tabular-nums">$1,388.00</span>
        </div>
        {/* scan line */}
        <div data-scan aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-10 -translate-y-1/2 opacity-0">
          <div className="absolute inset-x-0 top-1/2 h-px bg-coral shadow-[0_0_12px_2px_rgb(242_124_115/0.8)]" />
          <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-transparent to-coral/15" />
        </div>
      </div>

      <div data-result className="relative rounded-2xl border border-white/10 bg-white/[0.05] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">Take-home this week</div>
            <div data-amount className="num mt-0.5 text-[30px] font-bold leading-none text-white">
              $1,388
            </div>
          </div>
          <span data-stamp className="inline-flex -rotate-6 items-center gap-1 rounded-md border border-good/60 bg-good/15 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7ee2a1]">
            ✓ Verified
          </span>
        </div>
        <div className="mt-3">
          <div className="relative h-1.5 rounded-full bg-white/10">
            <div className="absolute inset-y-0 left-[22%] right-[28%] rounded-full bg-mist/50" />
            <div data-you className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-night bg-coral shadow-[0_0_0_3px_rgb(242_124_115/0.25)]" style={{ left: "34%" }} />
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-white/50">
            <span>You vs. drivers like you</span>
            <span>Example</span>
          </div>
        </div>
      </div>
    </div>
  );
}

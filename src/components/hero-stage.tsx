"use client";

import { useState } from "react";
import { SettlementDemo } from "./settlement-demo";

/**
 * The hero "product stage": what actually happens to a settlement, shown instead of told.
 * Left: the three steps, lit in sync with the demo. Center: the example settlement being read.
 * Right: the real verification checks FAIR HAUL runs, ticking off while it's read.
 * Why: trust comes from seeing the mechanism. Every check listed here is a real check in the app.
 */
const STEPS = [
  ["Snap your settlement", "PDF, photo or screenshot of your weekly pay sheet."],
  ["We read it and check it", "The numbers are pulled out. The file is deleted."],
  ["See where you stand", "Against drivers who haul what you haul."],
] as const;

const CHECKS = ["Name matches your CDL", "Gross minus deductions equals net", "Miles × rate adds up", "Not a duplicate upload", "Carrier's USDOT authority"];

export function HeroStage() {
  const [stage, setStage] = useState<0 | 1 | 2>(2);
  return (
    <div className="night-light relative overflow-hidden rounded-[28px] border border-white/10 p-5 text-white shadow-[0_40px_80px_-40px_rgb(8_16_28/0.65)] sm:p-8">
      <div className="grid items-center gap-8 lg:grid-cols-[1fr_minmax(0,400px)_1fr]">
        {/* Steps */}
        <ol className="hidden flex-col gap-5 lg:flex">
          {STEPS.map(([title, body], i) => {
            const on = stage === i;
            const done = stage > i;
            return (
              <li key={title} className="flex gap-3.5">
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-display text-[14px] font-bold transition-colors duration-300 ${
                    on ? "border-coral bg-coral text-ink" : done ? "border-coral/60 text-coral" : "border-white/20 text-white/50"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className={`font-display text-[20px] font-bold leading-tight transition-colors duration-300 ${on ? "text-white" : "text-white/55"}`}>{title}</span>
                  <span className={`text-[14px] leading-snug transition-colors duration-300 ${on ? "text-white/75" : "text-white/40"}`}>{body}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <SettlementDemo onStage={setStage} />

        {/* Checks */}
        <div className="hidden flex-col gap-3 lg:flex">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/45">Every upload is checked</div>
          <ul className="flex flex-col gap-2.5">
            {CHECKS.map((c, i) => {
              const ticked = stage >= 1;
              const delay = stage === 1 ? `${200 + i * 260}ms` : "0ms";
              return (
                <li
                  key={c}
                  className="flex items-center gap-2.5 text-[14.5px] transition-colors duration-300"
                  style={{ transitionDelay: delay, color: ticked ? "rgb(255 255 255 / 0.9)" : "rgb(255 255 255 / 0.4)" }}
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all duration-300"
                    style={{
                      transitionDelay: delay,
                      background: ticked ? "#15803d" : "transparent",
                      borderColor: ticked ? "#15803d" : "rgb(255 255 255 / 0.25)",
                    }}
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ opacity: ticked ? 1 : 0, transition: "opacity 300ms", transitionDelay: delay }}>
                      <path d="M5 12l5 5 9-10" />
                    </svg>
                  </span>
                  {c}
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-[13px] leading-snug text-white/45">Fail a check and the statement goes to a person for review before it counts.</p>
        </div>
      </div>
    </div>
  );
}

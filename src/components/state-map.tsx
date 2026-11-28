"use client";

import { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { gsap, ScrollTrigger, useGSAP } from "./gsap";
import Link from "next/link";
import type { StateShape } from "@/lib/us-map";
import { LockIcon } from "./icons";
import { RankBadge } from "./rank-badge";
import { Segmented } from "./segmented";
import { RULES } from "@/lib/rankings";

type StateStats = {
  drivers: number;
  published: boolean; // enough drivers to show pay
  level: number | null; // map shade 0-4
  medianCents: number | null; // null when locked (not signed up) or not published
  topCount: number;
  top: { rank: number; name: string; dot: string; medianCents: number | null }[] | null;
};

const RAMP = [18, 32, 48, 64, 82].map((p) => `color-mix(in oklab, var(--ink) ${p}%, var(--bg))`); // dark → light = lower → higher pay
const NO_DATA = "color-mix(in oklab, var(--ink) 7%, var(--bg))";
const usd = (cents: number) => "$" + (Math.round(cents / 100 / 5) * 5).toLocaleString("en-US");

export function StateMap(props: {
  shapes: StateShape[];
  viewBox: string;
  statsByEquipment: Record<string, Record<string, StateStats>>;
  equipmentOptions: { value: string; label: string }[];
  defaultEquipment: string;
  canSeeCarrierPay: boolean;
  names: Record<string, string>;
  signedIn: boolean;
  minDrivers: number;
}) {
  const { shapes, names } = props;
  const [equipment, setEquipment] = useState(props.defaultEquipment);
  const stats = useMemo(() => props.statsByEquipment[equipment] ?? {}, [props.statsByEquipment, equipment]);
  const eqLabel = props.equipmentOptions.find((o) => o.value === equipment)?.label ?? "";

  const colorFor = (code: string) => {
    const lv = stats[code]?.level;
    return lv == null ? NO_DATA : RAMP[lv];
  };

  const svgRef = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  // First time the map scrolls into view, states fill in west to east (explanation, once).
  useGSAP(
    () => {
      const svg = svgRef.current;
      if (!svg) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const paths = gsap.utils.toArray<SVGPathElement>(svg.querySelectorAll("path[role=button]"));
        const xs = paths.map((p) => p.getBBox().x);
        const max = Math.max(...xs) || 1;
        gsap.from(paths, {
          opacity: 0,
          duration: 0.5,
          ease: "power2.out",
          delay: (i) => (xs[i] / max) * 0.7,
          scrollTrigger: { trigger: svg, start: "top 80%", once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: svgRef },
  );
  void ScrollTrigger;

  const busiest = Object.entries(stats).sort((a, b) => b[1].drivers - a[1].drivers)[0]?.[0] ?? "IL";
  const [selected, setSelected] = useState<string>(busiest);
  const s = stats[selected];
  const name = names[selected] ?? selected;

  return (
    <div className="flex flex-col gap-5">
      <div className="fade-right -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        <Segmented label="Equipment" dark size="sm" options={props.equipmentOptions} value={equipment} onChange={setEquipment} />
        <span aria-hidden="true" className="w-6 flex-none md:hidden" />
      </div>
    <div className="flex flex-wrap gap-6">
      <div className="card relative isolate min-w-0 flex-[999_1_560px] overflow-hidden p-4 sm:p-6">
        <svg ref={svgRef} viewBox={props.viewBox} className="h-auto w-full" role="group" aria-label="Map of typical driver pay by state. Select a state for details.">
          {shapes.map((shape) => {
            const st = stats[shape.code];
            const label = `${shape.name}: ${
              st?.medianCents != null ? `typical take-home ${usd(st.medianCents)} a week` : st?.published ? "pay data available" : "not enough data yet"
            }`;
            const isSel = shape.code === selected;
            return (
              <path
                key={shape.code}
                d={shape.d}
                style={{ fill: colorFor(shape.code), stroke: isSel ? "var(--accent)" : "var(--card)" }}
                strokeWidth={isSel ? 2.5 : 0.8}
                className="cursor-pointer outline-none transition-[fill,filter] duration-300 hover:brightness-[0.92] focus-visible:brightness-90"
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-pressed={isSel}
                onClick={() => setSelected(shape.code)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(shape.code);
                  }
                }}
              >
                <title>{label}</title>
              </path>
            );
          })}
          {/* Draw the selected state's outline on top so its border isn't hidden by neighbors. */}
          {shapes
            .filter((x) => x.code === selected)
            .map((x) => (
              <path key="sel" d={x.d} fill="none" strokeWidth={3} pointerEvents="none" style={{ stroke: "var(--accent)" }} />
            ))}
        </svg>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-muted">
          <div className="flex items-center gap-2">
            <span>Lower pay</span>
            <span className="flex overflow-hidden rounded-full">
              {RAMP.map((c) => (
                <span key={c} className="h-2 w-8" style={{ background: c }} />
              ))}
            </span>
            <span>Higher pay</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-5 rounded-full border border-line-2" style={{ background: NO_DATA }} />
            Not enough data yet
          </div>
        </div>
      </div>

      <aside className="card flex min-w-0 flex-[1_1_300px] flex-col gap-5 self-start p-6 !shadow-[0_24px_50px_-28px_var(--shadow)]" aria-live="polite">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="map-state" className="text-[12px] font-medium uppercase tracking-[0.1em] text-muted">
            State
          </label>
          <select id="map-state" className="select-pill w-full !rounded-2xl" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {Object.entries(names)
              .sort((a, b) => a[1].localeCompare(b[1]))
              .map(([code, n]) => (
                <option key={code} value={code}>
                  {n}
                </option>
              ))}
          </select>
        </div>

        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={selected + equipment}
          className="flex flex-col gap-5"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
        <div className="flex flex-col gap-1">
          <h3 className="font-display text-[28px] font-bold text-fg">{name}</h3>
          {s?.published && s.medianCents == null ? (
            <>
              <div className="text-sm text-muted">Typical weekly take-home · {eqLabel.toLowerCase()}</div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <div aria-hidden="true" className="num select-none text-[44px] font-bold text-good blur-[8px]">
                  $8,888
                </div>
                <Link href="/signup" className="tap inline-flex items-center gap-1.5 text-[15px] font-semibold underline decoration-line-2 underline-offset-4">
                  <LockIcon size={15} /> Sign up to see pay
                </Link>
              </div>
              <div className="text-[13px] text-muted">From {s.drivers} verified drivers · last {RULES.windowWeeks} weeks</div>
            </>
          ) : s?.medianCents != null ? (
            <>
              <div className="text-sm text-muted">Typical weekly take-home · {eqLabel.toLowerCase()}</div>
              <div className="num text-[44px] font-bold leading-tight text-good">{usd(s.medianCents)}</div>
              <div className="text-[13px] text-muted">
                Median of {s.drivers} verified drivers, after every deduction · last {RULES.windowWeeks} weeks
              </div>
            </>
          ) : (
            <div className="text-[15px] leading-normal text-muted">
              Not enough data yet. We show a state once {props.minDrivers}+ verified drivers have reported
              {s?.drivers ? ` (${s.drivers} so far)` : ""}.
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="text-[15px] font-semibold text-brand">
            Top {equipment === "other" ? "" : eqLabel.toLowerCase() + " "}carriers in {name}
          </div>
          {!s || s.topCount === 0 ? (
            <div className="text-sm text-muted">No carriers ranked here yet. Carriers need {RULES.minStatements}+ statements from {RULES.minDrivers}+ drivers.</div>
          ) : s.top ? (
            <ol className="flex flex-col">
              {s.top.map((t) => (
                <li key={t.dot} className="border-b border-line last:border-0">
                  <Link href={`/carriers/${t.dot}`} className="flex items-center justify-between gap-3 py-2.5 text-fg no-underline hover:text-action">
                    <span className="flex items-center gap-3">
                      <RankBadge rank={t.rank} size="sm" />
                      <span className="text-[15px] font-semibold">{t.name}</span>
                    </span>
                    {t.medianCents != null ? (
                      <span className="num rounded-full bg-good-soft px-2.5 py-0.5 text-sm font-bold text-good">{usd(t.medianCents)}</span>
                    ) : null}
                  </Link>
                </li>
              ))}
              {!props.canSeeCarrierPay ? (
                <li className="pt-2 text-[13px]">
                  <Link href="/upload">Upload your first settlement</Link> to see what each one pays.
                </li>
              ) : null}
            </ol>
          ) : (
            <div className="relative min-h-[150px]">
              <ol aria-hidden="true" className="pointer-events-none flex select-none flex-col blur-[4px]">
                  {Array.from({ length: 3 }, (_, i) => (
                  <li key={i} className="flex items-center justify-between border-b border-line py-3 last:border-0">
                    <span className="flex items-center gap-3">
                      <RankBadge rank={i + 1} size="sm" />
                      <span className="inline-block h-3 w-32 rounded-full bg-soft/40" />
                    </span>
                    <span className="inline-block h-3 w-12 rounded-full bg-good/40" />
                  </li>
                ))}
              </ol>
              <div className="absolute inset-0 flex items-center justify-center">
                <Link href="/signup" className="btn-primary !min-h-11 !text-[15px]">
                  Sign up to see them
                </Link>
              </div>
            </div>
          )}
        </div>
        </motion.div>
        </AnimatePresence>
      </aside>
    </div>
    </div>
  );
}

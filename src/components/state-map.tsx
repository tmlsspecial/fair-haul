"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { StateShape } from "@/lib/us-map";
import { LockIcon } from "./icons";

type StateStats = {
  drivers: number;
  published: boolean; // enough drivers to show pay
  level: number | null; // map shade 0-4
  medianCents: number | null; // null when locked (not signed up) or not published
  topCount: number;
  top: { rank: number; name: string; dot: string; medianCents: number | null }[] | null;
};

const RAMP = ["#D7E2EC", "#B5C8DA", "#8FA9C3", "#6787A8", "#44617F"]; // mist blue, light → deep = lower → higher pay
const NO_DATA = "#EDF0F3";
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

  const busiest = Object.entries(stats).sort((a, b) => b[1].drivers - a[1].drivers)[0]?.[0] ?? "IL";
  const [selected, setSelected] = useState<string>(busiest);
  const s = stats[selected];
  const name = names[selected] ?? selected;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Equipment">
        {props.equipmentOptions.map((o) => (
          <button key={o.value} type="button" className="chip" aria-current={o.value === equipment} aria-pressed={o.value === equipment} onClick={() => setEquipment(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    <div className="flex flex-wrap gap-6">
      <div className="min-w-0 flex-[999_1_560px]">
        <svg viewBox={props.viewBox} className="h-auto w-full" role="group" aria-label="Map of typical driver pay by state. Select a state for details.">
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
                fill={colorFor(shape.code)}
                stroke={isSel ? "#B8443E" : "#FFFFFF"}
                strokeWidth={isSel ? 2.5 : 0.8}
                className="cursor-pointer outline-none transition-[fill] hover:brightness-95 focus-visible:brightness-90"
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
              <path key="sel" d={x.d} fill="none" stroke="#B8443E" strokeWidth={2.5} pointerEvents="none" />
            ))}
        </svg>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
          <div className="flex items-center gap-2">
            <span>Lower pay</span>
            <span className="flex overflow-hidden rounded">
              {RAMP.map((c) => (
                <span key={c} className="h-3 w-7" style={{ background: c }} />
              ))}
            </span>
            <span>Higher pay</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-5 rounded border border-line-2" style={{ background: NO_DATA }} />
            Not enough data yet
          </div>
        </div>
      </div>

      <aside className="card flex min-w-0 flex-[1_1_300px] flex-col gap-4 self-start p-6" aria-live="polite">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="map-state" className="text-[13px] font-semibold text-muted">
            State
          </label>
          <select id="map-state" className="field" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {Object.entries(names)
              .sort((a, b) => a[1].localeCompare(b[1]))
              .map(([code, n]) => (
                <option key={code} value={code}>
                  {n}
                </option>
              ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="font-display text-2xl font-bold text-brand">{name}</h3>
          {s?.published && s.medianCents == null ? (
            <>
              <div className="text-sm text-muted">Typical weekly take-home · {eqLabel.toLowerCase()}</div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <div aria-hidden="true" className="select-none font-display text-4xl font-bold text-good blur-[7px]">
                  $8,888
                </div>
                <Link href="/signup" className="inline-flex items-center gap-1.5 text-[14px] font-semibold">
                  <LockIcon size={15} color="#B8443E" /> Sign up free to see pay
                </Link>
              </div>
              <div className="text-[13px] text-muted">From {s.drivers} verified drivers · last 8 weeks</div>
            </>
          ) : s?.medianCents != null ? (
            <>
              <div className="text-sm text-muted">Typical weekly take-home · {eqLabel.toLowerCase()}</div>
              <div className="font-display text-4xl font-bold text-good">{usd(s.medianCents)}</div>
              <div className="text-[13px] text-muted">
                Median of {s.drivers} verified drivers, after every deduction · last 8 weeks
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
            <div className="text-sm text-muted">No carriers ranked here yet. Carriers need 8+ statements from 4+ drivers.</div>
          ) : s.top ? (
            <ol className="flex flex-col">
              {s.top.map((t) => (
                <li key={t.dot} className="border-b border-line last:border-0">
                  <Link href={`/carriers/${t.dot}`} className="flex items-center justify-between gap-3 py-2.5 text-fg no-underline hover:text-action">
                    <span className="flex items-center gap-3">
                      <span className="font-display font-bold text-brand">#{t.rank}</span>
                      <span className="text-[15px] font-semibold">{t.name}</span>
                    </span>
                    {t.medianCents != null ? (
                      <span className="text-sm font-bold text-good">{usd(t.medianCents)}</span>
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
                      <span className="font-display font-bold text-brand">#{i + 1}</span>
                      <span className="inline-block h-3 w-32 rounded-full bg-soft/40" />
                    </span>
                    <span className="inline-block h-3 w-12 rounded-full bg-good/40" />
                  </li>
                ))}
              </ol>
              <div className="absolute inset-0 flex items-center justify-center">
                <Link href="/signup" className="btn-primary !min-h-11 !text-[15px]">
                  Sign up free to see them
                </Link>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
    </div>
  );
}

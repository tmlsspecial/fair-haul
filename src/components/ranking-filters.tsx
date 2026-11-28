"use client";

import { useRouter } from "next/navigation";

type Opt = { value: string; label: string };

export function RankingFilters(props: {
  basePath: string;
  state: string | null;
  equipment: string;
  sort: string;
  states: { code: string; name: string; hasData: boolean }[];
  equipmentOptions: Opt[];
  sorts: Opt[];
}) {
  const router = useRouter();
  const go = (next: Partial<{ state: string; equipment: string; sort: string }>) => {
    const p = new URLSearchParams();
    const state = next.state ?? props.state ?? "";
    const equipment = next.equipment ?? props.equipment;
    const sort = next.sort ?? props.sort;
    if (state) p.set("state", state);
    if (equipment !== "dry_van") p.set("equipment", equipment);
    if (sort !== "overall") p.set("sort", sort);
    const qs = p.toString();
    router.push(`${props.basePath}${qs ? "?" + qs : ""}${props.basePath === "/" ? "#rankings" : ""}`, { scroll: false });
  };

  const select = "select-pill";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex flex-wrap gap-2">
        <label htmlFor="rk-state" className="sr-only">
          State
        </label>
        <select id="rk-state" className={select} value={props.state ?? ""} onChange={(e) => go({ state: e.target.value })}>
          <option value="">All states</option>
          {props.states.map((s) => (
            <option key={s.code} value={s.code} disabled={!s.hasData}>
              {s.name}
              {s.hasData ? "" : " — not enough data yet"}
            </option>
          ))}
        </select>
        <label htmlFor="rk-equip" className="sr-only">
          Equipment
        </label>
        <select id="rk-equip" className={select} value={props.equipment} onChange={(e) => go({ equipment: e.target.value })}>
          {props.equipmentOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div role="group" aria-label="Sort by" className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-card-2/70 p-1">
        {props.sorts.map((s) => {
          const on = s.value === props.sort;
          return (
            <button
              key={s.value}
              type="button"
              aria-current={on}
              onClick={() => go({ sort: s.value })}
              className={`min-h-9 rounded-full px-4 text-[13px] font-semibold transition-all duration-200 ${
                on ? "bg-card text-fg shadow-[0_1px_3px_rgb(14_16_20/0.12)]" : "text-muted hover:text-fg"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

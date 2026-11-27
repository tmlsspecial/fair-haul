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

  const select = "min-h-11 rounded-full border bg-card px-3.5 text-sm font-semibold text-fg";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="rk-state" className="sr-only">
        State
      </label>
      <select id="rk-state" className={`${select} border-action`} value={props.state ?? ""} onChange={(e) => go({ state: e.target.value })}>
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
      <select id="rk-equip" className={`${select} border-line-2`} value={props.equipment} onChange={(e) => go({ equipment: e.target.value })}>
        {props.equipmentOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {props.sorts.map((s) => (
        <button key={s.value} type="button" className="chip" aria-current={s.value === props.sort} onClick={() => go({ sort: s.value })}>
          {s.label}
        </button>
      ))}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { Segmented } from "./segmented";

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

  // Phone: three full-width dropdowns (state on its own row, equipment and sort side by side).
  // The four-way sort toggle is 30px wider than a phone screen and made the whole page slide sideways.
  return (
    <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center md:gap-3">
      <label htmlFor="rk-state" className="sr-only">
        State
      </label>
      <select id="rk-state" className={`${select} col-span-2 w-full min-w-0 md:w-auto`} value={props.state ?? ""} onChange={(e) => go({ state: e.target.value })}>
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
      <select id="rk-equip" className={`${select} w-full min-w-0 md:w-auto`} value={props.equipment} onChange={(e) => go({ equipment: e.target.value })}>
        {props.equipmentOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <label htmlFor="rk-sort" className="sr-only">
        Sort by
      </label>
      <select id="rk-sort" className={`${select} w-full min-w-0 md:hidden`} value={props.sort} onChange={(e) => go({ sort: e.target.value })}>
        {props.sorts.map((o) => (
          <option key={o.value} value={o.value}>
            Sort: {o.label}
          </option>
        ))}
      </select>
      <div className="hidden md:block">
        <Segmented label="Sort by" options={props.sorts} value={props.sort} onChange={(v) => go({ sort: v })} />
      </div>
    </div>
  );
}

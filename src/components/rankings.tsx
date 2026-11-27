import Link from "next/link";
import type { RankingRow } from "@/lib/data";
import { EQUIPMENT, US_STATES } from "@/lib/data";
import { formatUsd, roundMoney } from "@/lib/stats";
import { RankingFilters } from "./ranking-filters";

const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 100)}%`);

export const SORTS = [
  ["overall", "Overall"],
  ["take_home", "Take-home"],
  ["home_time", "Home time"],
  ["pay_accuracy", "Pay accuracy"],
] as const;

export function RankingsHeader(props: {
  title: string;
  state: string | null;
  equipment: string;
  sort: string;
  statesWithData: Set<string>;
  basePath: string;
}) {
  const stateOptions = Object.entries(US_STATES)
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([code, name]) => ({ code, name, hasData: props.statesWithData.has(code) }));

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold leading-tight">{props.title}</h2>
        <div className="text-[15px] text-muted">
          Median weekly take-home from verified statements · last 8 weeks · pick a state to narrow it down
        </div>
      </div>
      <RankingFilters
        basePath={props.basePath}
        state={props.state}
        equipment={props.equipment}
        sort={props.sort}
        states={stateOptions}
        equipmentOptions={Object.entries(EQUIPMENT).map(([value, label]) => ({ value, label }))}
        sorts={SORTS.map(([value, label]) => ({ value, label }))}
      />
    </div>
  );
}

export function RankingsTable({ rows, showState = true, limit }: { rows: RankingRow[]; showState?: boolean; limit?: number }) {
  const list = limit ? rows.slice(0, limit) : rows;
  if (list.length === 0) {
    return (
      <div className="card p-8 text-center text-muted">
        No carriers here have enough verified statements to rank yet. Carriers need 8+ statements from 4+ drivers.
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[760px] border-collapse text-[15px]">
        <thead>
          <tr className="bg-panel text-left text-[13px] text-muted">
            <th scope="col" className="px-5 py-3.5 font-semibold">Rank</th>
            <th scope="col" className="px-5 py-3.5 font-semibold">Carrier</th>
            {showState ? <th scope="col" className="px-5 py-3.5 font-semibold">State</th> : null}
            <th scope="col" className="px-5 py-3.5 font-semibold">Median take-home</th>
            <th scope="col" className="px-5 py-3.5 font-semibold">Pay as promised</th>
            <th scope="col" className="px-5 py-3.5 font-semibold">Home time honored</th>
            <th scope="col" className="px-5 py-3.5 font-semibold">Verified statements</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.carrierId} className="border-t border-line">
              <td className="px-5 py-4 font-display text-lg font-bold">#{r.rank}</td>
              <td className="px-5 py-4 font-semibold">
                <Link href={`/carriers/${r.carrier.dot}`} className="text-fg">
                  {r.carrier.legalName}
                </Link>
              </td>
              {showState ? <td className="px-5 py-4 text-soft">{r.carrier.state ?? "—"}</td> : null}
              <td className="px-5 py-4 font-bold">{formatUsd(roundMoney(r.medianTakeHomeCents))}</td>
              <td className="px-5 py-4">{pct(r.payAccuracy)}</td>
              <td className="px-5 py-4">{pct(r.homeTime)}</td>
              <td className="px-5 py-4 text-muted">
                {r.statementCount} · {r.driverCount} drivers
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

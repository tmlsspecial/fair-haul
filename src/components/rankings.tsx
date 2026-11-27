import Link from "next/link";
import type { RankingRow } from "@/lib/data";
import { EQUIPMENT, US_STATES } from "@/lib/data";
import { formatUsd, roundMoney } from "@/lib/stats";
import { RankingFilters } from "./ranking-filters";
import { LockIcon, CheckIcon } from "./icons";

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
  locked?: boolean;
}) {
  const stateOptions = Object.entries(US_STATES)
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([code, name]) => ({ code, name, hasData: props.statesWithData.has(code) }));

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold leading-tight text-brand">{props.title}</h2>
        <div className="text-[15px] text-muted">
          Median weekly take-home from verified statements · last 8 weeks · pick a state to narrow it down
        </div>
      </div>
      {props.locked ? null : (
        <RankingFilters
          basePath={props.basePath}
          state={props.state}
          equipment={props.equipment}
          sort={props.sort}
          states={stateOptions}
          equipmentOptions={Object.entries(EQUIPMENT).map(([value, label]) => ({ value, label }))}
          sorts={SORTS.map(([value, label]) => ({ value, label }))}
        />
      )}
    </div>
  );
}

const HEAD = ["Rank", "Carrier", "State", "Median take-home", "Pay as promised", "Home time honored", "Verified statements"];

function Table({ children, showState = true }: { children: React.ReactNode; showState?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full min-w-[760px] border-collapse text-[15px]">
        <thead>
          <tr className="bg-card-2 text-left text-[13px] text-muted">
            {HEAD.filter((h) => showState || h !== "State").map((h) => (
              <th key={h} scope="col" className="px-5 py-3.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function RankingsTable({ rows, showState = true, limit, showPay = true }: { rows: RankingRow[]; showState?: boolean; limit?: number; showPay?: boolean }) {
  const list = limit ? rows.slice(0, limit) : rows;
  if (list.length === 0) {
    return (
      <div className="card p-8 text-center text-muted">
        No carriers here have enough verified statements to rank yet. Carriers need 8+ statements from 4+ drivers.
      </div>
    );
  }
  return (
    <Table showState={showState}>
      {list.map((r) => (
        <tr key={r.carrierId} className="border-t border-line">
          <td className={`px-5 py-4 font-display text-lg font-bold text-brand`}>#{r.rank}</td>
          <td className="px-5 py-4 font-semibold">
            <Link href={`/carriers/${r.carrier.dot}`} className="text-fg hover:text-action">
              {r.carrier.legalName}
            </Link>
          </td>
          {showState ? <td className="px-5 py-4 text-soft">{r.carrier.state ?? "—"}</td> : null}
          <td className="px-5 py-4 font-bold text-good">
            {showPay ? (
              formatUsd(roundMoney(r.medianTakeHomeCents))
            ) : (
              <Link href="/upload" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-action">
                <LockIcon size={14} color="#B8443E" /> Upload to see
              </Link>
            )}
          </td>
          <td className="px-5 py-4">{pct(r.payAccuracy)}</td>
          <td className="px-5 py-4">{pct(r.homeTime)}</td>
          <td className="px-5 py-4 text-muted">
            {r.statementCount} · {r.driverCount} drivers
          </td>
        </tr>
      ))}
    </Table>
  );
}

/**
 * What logged-out visitors see. These rows are placeholders, not real carriers:
 * no ranking data is sent to the browser until someone signs up.
 */
export function LockedRankings({ rows = 5 }: { rows?: number }) {
  const bar = (w: string, extra = "") => <span className={`inline-block h-3 rounded-full bg-line-2 align-middle ${extra}`} style={{ width: w }} />;
  const widths = ["62%", "48%", "70%", "55%", "40%", "66%", "52%", "58%"];
  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none select-none blur-[5px]">
        <Table>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i} className="border-t border-line">
              <td className="px-5 py-4 font-display text-lg font-bold text-brand">#{i + 1}</td>
              <td className="px-5 py-4">{bar(widths[i % widths.length], "!bg-soft/40")}</td>
              <td className="px-5 py-4">{bar("28px")}</td>
              <td className="px-5 py-4">{bar("64px", "!bg-good/40")}</td>
              <td className="px-5 py-4">{bar("40px")}</td>
              <td className="px-5 py-4">{bar("40px")}</td>
              <td className="px-5 py-4">{bar("90px")}</td>
            </tr>
          ))}
        </Table>
      </div>
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="card flex max-w-[440px] flex-col items-center gap-3 px-7 py-6 text-center shadow-lg">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-action-soft">
            <LockIcon color="#B8443E" size={22} />
          </div>
          <h3 className="font-display text-xl font-bold text-brand">See who really pays the most</h3>
          <p className="text-[15px] leading-normal text-muted">Rankings are for verified drivers only. Sign up free with your phone and CDL. It takes about a minute.</p>
          <Link href="/signup" className="btn-primary w-full">
            Sign up free to unlock
          </Link>
          <div className="flex items-center gap-1.5 text-[13px] text-muted">
            <CheckIcon color="#15803D" size={14} /> Your name is never shown to anyone
          </div>
        </div>
      </div>
    </div>
  );
}

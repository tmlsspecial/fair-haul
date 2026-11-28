import Link from "next/link";
import type { RankingRow } from "@/lib/data";
import { EQUIPMENT, US_STATES } from "@/lib/data";
import { formatUsd, roundMoney } from "@/lib/stats";
import { RankingFilters } from "./ranking-filters";
import { LockIcon, CheckIcon } from "./icons";
import { RankBadge } from "./rank-badge";
export { RankBadge };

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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <span className="eyebrow">Live rankings</span>
        <h2 className="section-title">{props.title}</h2>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-muted">
          Median weekly take-home from verified statements over the last 8 weeks. Pick a state to narrow it down.
        </p>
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

function initials(name: string) {
  const words = name.replace(/\b(INC|LLC|CORP|CO|LTD|THE)\b\.?/gi, "").trim().split(/\s+/).filter(Boolean);
  return (words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "");
}

function Meter({ v }: { v: number | null }) {
  if (v == null) return <span className="text-muted">—</span>;
  const p = Math.round(v * 100);
  return (
    <span className="flex items-center gap-2.5">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full bg-mist-deep" style={{ width: `${p}%` }} />
      </span>
      <span className="num text-[14px] font-semibold text-soft">{p}%</span>
    </span>
  );
}

const HEAD = ["Rank", "Carrier", "State", "Median take-home", "Pay as promised", "Home time honored", "Verified statements"];

function Table({ children, showState = true }: { children: React.ReactNode; showState?: boolean }) {
  return (
    <div className="card overflow-hidden !p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-[15px]">
          <thead>
            <tr className="border-b border-line bg-card-2/60 text-left">
              {HEAD.filter((h) => showState || h !== "State").map((h) => (
                <th key={h} scope="col" className="px-5 py-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

export function RankingsTable({ rows, showState = true, limit, showPay = true }: { rows: RankingRow[]; showState?: boolean; limit?: number; showPay?: boolean }) {
  const list = limit ? rows.slice(0, limit) : rows;
  if (list.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-2 p-10 text-center">
        <div className="font-display text-lg font-bold text-brand">No ranked carriers here yet</div>
        <p className="max-w-[420px] text-[15px] text-muted">Carriers need 8+ verified statements from 4+ drivers before they show up.</p>
      </div>
    );
  }
  return (
    <Table showState={showState}>
      {list.map((r) => (
        <tr key={r.carrierId} className="group border-t border-line transition-colors first:border-0 hover:bg-card-2/50">
          <td className="px-5 py-4">
            <RankBadge rank={r.rank} />
          </td>
          <td className="px-5 py-4">
            <Link href={`/carriers/${r.carrier.dot}`} className="flex items-center gap-3 font-semibold text-fg no-underline group-hover:text-action">
              <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand font-display text-[13px] font-bold uppercase text-white">
                {initials(r.carrier.legalName)}
              </span>
              <span className="min-w-0">
                <span className="block truncate">{r.carrier.legalName}</span>
                <span className="block font-mono text-[11px] font-normal tracking-wide text-muted">USDOT {r.carrier.dot}</span>
              </span>
            </Link>
          </td>
          {showState ? <td className="px-5 py-4 font-mono text-[13px] text-soft">{r.carrier.state ?? "—"}</td> : null}
          <td className="px-5 py-4">
            {showPay ? (
              <span className="num inline-flex items-center rounded-full bg-good-soft px-3 py-1 text-[16px] font-bold text-good">
                {formatUsd(roundMoney(r.medianTakeHomeCents))}
              </span>
            ) : (
              <Link href="/upload" className="inline-flex items-center gap-1.5 rounded-full border border-action/25 bg-action-soft px-3 py-1 text-[13px] font-semibold text-action no-underline">
                <LockIcon size={13} color="#B5490A" /> Upload to see
              </Link>
            )}
          </td>
          <td className="px-5 py-4">
            <Meter v={r.payAccuracy} />
          </td>
          <td className="px-5 py-4">
            <Meter v={r.homeTime} />
          </td>
          <td className="px-5 py-4 text-[14px] text-muted">
            <span className="num font-semibold text-soft">{r.statementCount}</span> · {r.driverCount} drivers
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
      <div aria-hidden="true" className="pointer-events-none select-none blur-[6px]">
        <Table>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i} className="border-t border-line first:border-0">
              <td className="px-5 py-4">
                <RankBadge rank={i + 1} />
              </td>
              <td className="px-5 py-4">
                <span className="flex items-center gap-3">
                  <span className="h-9 w-9 rounded-xl bg-brand/80" />
                  {bar(widths[i % widths.length], "!bg-soft/40")}
                </span>
              </td>
              <td className="px-5 py-4">{bar("28px")}</td>
              <td className="px-5 py-4">{bar("80px", "!h-6 !bg-good/30")}</td>
              <td className="px-5 py-4">{bar("70px")}</td>
              <td className="px-5 py-4">{bar("70px")}</td>
              <td className="px-5 py-4">{bar("90px")}</td>
            </tr>
          ))}
        </Table>
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-page/0 via-page/40 to-page/0 p-4">
        <div className="card flex max-w-[440px] flex-col items-center gap-3.5 px-8 py-7 text-center !shadow-[0_30px_60px_-24px_rgb(35_39_46/0.45)]">
          <div className="flex h-12 w-12 animate-pulse-ring items-center justify-center rounded-full bg-action-soft">
            <LockIcon color="#B5490A" size={22} />
          </div>
          <h3 className="font-display text-[26px] font-bold leading-tight text-brand">Who really pays the most?</h3>
          <p className="text-[15px] leading-normal text-muted">Drivers already know. The rankings are for verified drivers, so sign up with your phone and CDL. Free, and about a minute.</p>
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

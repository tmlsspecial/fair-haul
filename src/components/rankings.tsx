import Link from "next/link";
import type { RankingRow } from "@/lib/data";
import { EQUIPMENT, US_STATES } from "@/lib/data";
import { formatUsd, plural, roundMoney } from "@/lib/stats";
import { RULES } from "@/lib/rankings";
import { RankingFilters } from "./ranking-filters";
import { LockIcon, CheckIcon } from "./icons";
import { RankBadge } from "./rank-badge";
import { ShareSite } from "./share-site";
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
        <h1 className="section-title">{props.title}</h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-muted">
          Median weekly take-home from verified statements over the last {RULES.windowWeeks} weeks.{props.locked ? "" : " Pick a state to narrow it down."}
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

function Table({ children, showState = true, placeholder = false }: { children: React.ReactNode; showState?: boolean; placeholder?: boolean }) {
  // A real table can be scrolled sideways from the keyboard. The blurred placeholder is decoration, so it takes no focus.
  const region = placeholder ? {} : { tabIndex: 0, role: "region", "aria-label": "Carrier rankings table" };
  return (
    <div className="card overflow-hidden !p-0">
      <div className="overflow-x-auto" {...region}>
        <table className="w-full min-w-[720px] border-collapse text-[15px]">
          <thead>
            <tr className="border-b border-line bg-card-2/60 text-left">
              {HEAD.filter((h) => showState || h !== "State").map((h) => (
                <th key={h} scope="col" className="px-5 py-3.5 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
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

/**
 * The second line of a phone row: state and the two ratings, leaving out anything nobody has answered yet.
 * Each part is glued with non-breaking spaces, so on a narrow phone the line breaks between parts and
 * never strands a lone "100%" on the next line.
 */
function phoneMeta(r: RankingRow, showState: boolean) {
  const nb = (t: string) => t.replace(/ /g, "\u00a0");
  const parts: string[] = [];
  if (showState && r.carrier.state) parts.push(r.carrier.state);
  if (r.payAccuracy != null) parts.push(nb(`Pay as promised ${Math.round(r.payAccuracy * 100)}%`));
  if (r.homeTime != null) parts.push(nb(`Home time ${Math.round(r.homeTime * 100)}%`));
  return parts.join(" · ");
}

export function RankingsTable({ rows, showState = true, limit, showPay = true }: { rows: RankingRow[]; showState?: boolean; limit?: number; showPay?: boolean }) {
  const list = limit ? rows.slice(0, limit) : rows;
  if (list.length === 0) {
    // Launch-day reality for most filters: nothing ranked yet. Say what gets a carrier on the board, and offer the next step.
    return (
      <div className="card flex flex-col items-center gap-4 px-6 py-10 text-center">
        <div className="flex flex-col items-center gap-2">
          <h2 className="font-display text-[22px] font-bold text-fg">No ranked carriers here yet</h2>
          <p className="max-w-[440px] text-[16px] leading-relaxed text-muted">
            A carrier goes on the board at {RULES.minStatements} verified statements from {RULES.minDrivers} different drivers. Every settlement moves one closer.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <Link href="/upload" className="btn-primary">
            Upload a settlement
          </Link>
          <ShareSite />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {showPay ? null : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[14px] border border-line-2 px-5 py-4">
          <span className="flex items-center gap-3 text-[16px] font-bold">
            <LockIcon size={18} /> Take-home pay unlocks after your first upload.
          </span>
          <Link href="/upload" className="btn-primary !min-h-[46px] !text-[15px]">
            Upload my settlement
          </Link>
        </div>
      )}

      {/* Phone: one row per carrier with the pay in view. The wide table would hide take-home off the right edge. */}
      <ol className="card divide-y divide-line overflow-hidden !p-0 md:hidden">
        {list.map((r) => (
          <li key={r.carrierId}>
            <Link
              href={`/carriers/${r.carrier.dot}`}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-4 text-fg no-underline active:bg-card-2"
            >
              <RankBadge rank={r.rank} />
              {/* Two lines for long legal names: cutting a carrier's name short hides the one thing the row is about. */}
              <span className="line-clamp-2 text-[16px] font-semibold leading-tight [overflow-wrap:anywhere]">{r.carrier.legalName}</span>
              {showPay ? (
                <span className="num rounded-full bg-good-soft px-3 py-1 text-[16px] font-bold text-good">
                  {formatUsd(roundMoney(r.medianTakeHomeCents))}
                  <span className="sr-only"> median weekly take-home</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted">
                  <LockIcon size={13} /> Locked
                </span>
              )}
              <span className="col-start-2 col-end-4 text-[13px] leading-snug text-muted">{phoneMeta(r, showState)}</span>
            </Link>
          </li>
        ))}
      </ol>

      <div className="hidden md:block">
        <Table showState={showState}>
          {list.map((r) => (
            <tr key={r.carrierId} className="group border-t border-line transition-colors first:border-0 hover:bg-card-2/50">
              <td className="px-5 py-4">
                <RankBadge rank={r.rank} />
              </td>
              <td className="px-5 py-4">
                <Link href={`/carriers/${r.carrier.dot}`} className="flex items-center gap-3 font-semibold text-fg no-underline group-hover:text-action">
                  <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand font-display text-[13px] font-bold uppercase text-inv">
                    {initials(r.carrier.legalName)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate">{r.carrier.legalName}</span>
                    <span className="block text-[12px] font-normal tracking-wide text-muted">USDOT {r.carrier.dot}</span>
                  </span>
                </Link>
              </td>
              {showState ? <td className="px-5 py-4 text-[13px] text-soft">{r.carrier.state ?? "—"}</td> : null}
              <td className="px-5 py-4">
                {showPay ? (
                  <span className="num inline-flex items-center rounded-full bg-good-soft px-3 py-1 text-[16px] font-bold text-good">
                    {formatUsd(roundMoney(r.medianTakeHomeCents))}
                  </span>
                ) : (
                  <Link href="/upload" className="inline-flex items-center gap-1.5 rounded-full border border-action/25 bg-action-soft px-3 py-1 text-[13px] font-semibold text-action no-underline">
                    <LockIcon size={13} /> Upload to see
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
                <span className="num font-semibold text-soft">{r.statementCount}</span> · {plural(r.driverCount, "driver")}
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}

function UpRight() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17L17 7" />
      <path d="M9 7h8v8" />
    </svg>
  );
}

/**
 * Home page rankings as an overhead exit sign: the top three carriers by median weekly take-home.
 * Logged out, every name and number is a redacted bar (no ranking data is sent to the browser).
 * Signed in, the real top three show; pay stays hidden until the driver's first upload.
 * anyRanked = at least one carrier has made the board for this equipment. When none has, the sign says
 * so to everyone, logged in or not: redacted bars with a LOCKED tag would promise names that don't exist yet.
 */
export function ExitSign({
  rows,
  locked,
  showPay,
  equipmentLabel,
  anyRanked,
}: {
  rows: RankingRow[] | null;
  locked: boolean;
  showPay: boolean;
  equipmentLabel: string;
  anyRanked: boolean;
}) {
  const list = rows?.slice(0, 3) ?? [];
  const masked = ["min(260px,50%)", "min(200px,42%)", "min(290px,54%)"];
  const row = "flex items-center justify-between gap-5 border-b border-on-accent/35 py-[22px] last:border-0 last:pb-1.5";
  const showMasked = locked && anyRanked;
  return (
    <div className="relative w-full max-w-[820px] pt-11">
      <span aria-hidden="true" className="sign-tab absolute left-[clamp(20px,4vw,44px)] top-0 flex h-[50px] items-center px-[18px] text-[17px] font-black tracking-[0.06em]">
        EXIT 1
      </span>
      <div className="sign px-[clamp(22px,3.4vw,48px)] py-[clamp(26px,3vw,40px)]">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b-2 border-on-accent/50 pb-5">
          <div className="flex flex-col gap-1.5">
            <h3 className="text-[clamp(20px,2vw,26px)] font-black tracking-[0.04em]">HIGHEST TAKE-HOME</h3>
            <span className="text-[16px] font-semibold">{equipmentLabel} · median weekly net</span>
          </div>
          {showMasked ? (
            <span className="flex items-center gap-1.5 rounded-[6px] border-[1.5px] border-on-accent px-2.5 pb-1 pt-1.5 font-mono text-[12px] tracking-[0.08em]">
              <LockIcon size={13} /> LOCKED
            </span>
          ) : null}
        </div>
        {showMasked ? (
          masked.map((w, i) => (
            <div key={i} className={row} aria-hidden="true">
              <span className="block h-5 rounded-[4px] bg-on-accent/40" style={{ width: w }} />
              <span className="flex items-center gap-3.5">
                <span className="block h-[26px] w-[clamp(84px,11vw,118px)] rounded-[4px] bg-on-accent/40" />
                <span className="text-[15px] font-bold">/wk</span>
                <UpRight />
              </span>
            </div>
          ))
        ) : list.length ? (
          list.map((r) => (
            <Link key={r.carrierId} href={`/carriers/${r.carrier.dot}`} className={`${row} !text-on-accent no-underline hover:underline`}>
              <span className="min-w-0 truncate text-[clamp(18px,1.8vw,22px)] font-extrabold">{r.carrier.legalName}</span>
              {showPay ? (
                <span className="flex items-center gap-3.5 whitespace-nowrap text-[clamp(22px,2.4vw,30px)] font-black">
                  {formatUsd(roundMoney(r.medianTakeHomeCents))}
                  <span className="text-[15px] font-bold">/wk</span>
                  <UpRight />
                </span>
              ) : (
                <span className="flex items-center gap-1.5 whitespace-nowrap text-[14px] font-bold">
                  <LockIcon size={14} /> Upload to see pay
                </span>
              )}
            </Link>
          ))
        ) : (
          <p className="max-w-[560px] pt-6 text-[clamp(17px,1.6vw,20px)] font-semibold leading-relaxed">
            No carrier has made the board yet. One goes up at {RULES.minStatements} statements from {RULES.minDrivers} different drivers.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * What logged-out visitors see on the rankings page. The rows are placeholders, not real carriers:
 * no ranking data is sent to the browser until someone signs up.
 * When nothing is ranked yet (anyRanked = false) there is nothing to blur, so it says that plainly instead.
 */
export function LockedRankings({ rows = 5, anyRanked = true }: { rows?: number; anyRanked?: boolean }) {
  if (!anyRanked) {
    return (
      <div className="card flex flex-col items-center gap-4 px-6 py-12 text-center">
        <div className="flex flex-col items-center gap-2">
          <h2 className="font-display text-[26px] font-bold leading-tight text-fg">No carrier has made the board yet</h2>
          <p className="max-w-[460px] text-[16px] leading-relaxed text-muted">
            A carrier goes on the board at {RULES.minStatements} verified statements from {RULES.minDrivers} different drivers. Add one of yours and
            you help put your carrier on it.
          </p>
        </div>
        <Link href="/signup" className="btn-primary">
          Add my settlement
        </Link>
        <div className="flex items-center gap-1.5 text-[13.5px] text-muted">
          <CheckIcon size={14} /> Your name is never shown to anyone
        </div>
      </div>
    );
  }
  const bar = (w: string, extra = "") => <span className={`inline-block h-3 rounded-full bg-line-2 align-middle ${extra}`} style={{ width: w }} />;
  const widths = ["62%", "48%", "70%", "55%", "40%", "66%", "52%", "58%"];
  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none select-none blur-[6px]">
        <Table placeholder>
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
        <div className="card flex max-w-[440px] flex-col items-center gap-3.5 px-8 py-7 text-center !shadow-[0_30px_60px_-24px_var(--shadow)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-action-soft">
            <LockIcon size={22} />
          </div>
          <h2 className="font-display text-[26px] font-bold leading-tight text-fg">Who really pays the most?</h2>
          <p className="text-[15px] leading-normal text-muted">Drivers already know. The rankings are for verified drivers, so sign up with your phone and CDL. It takes about a minute.</p>
          <Link href="/signup" className="btn-primary w-full">
            Unlock the rankings
          </Link>
          <div className="flex items-center gap-1.5 text-[13.5px] text-muted">
            <CheckIcon size={14} /> Your name is never shown to anyone
          </div>
        </div>
      </div>
    </div>
  );
}

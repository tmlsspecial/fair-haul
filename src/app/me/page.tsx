import { FoundingBadge } from "@/components/founding-badge";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { getSession } from "@/lib/session";
import { EQUIPMENT, getDriver, getDriverStatements, foundingNumber } from "@/lib/data";
import { formatUsd } from "@/lib/stats";
import { logout } from "../signup/actions";
import { Stars } from "@/components/stars";
import { balanceOf, starSwitches } from "@/lib/star-program";

export const metadata = { title: "My pay" };

const STATUS: Record<string, [string, string]> = {
  verified: ["Counted", "text-good"],
  flagged: ["In review", "text-action"],
  rejected: ["Not counted", "text-bad"],
  pending_confirm: ["Needs your OK", "text-muted"],
};

/** "2026-11-23" -> "Nov 23, 2026" (the stored date is a plain calendar day, so read it as UTC). */
function weekEnding(d: string) {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default async function MePage() {
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (!driver) redirect("/signup");
  const rows = await getDriverStatements(driver.id);
  const founding = await foundingNumber(driver);
  const counted = rows.filter((r) => r.st.status === "verified" && r.st.netCents != null);
  const total = counted.reduce((s, r) => s + (r.st.netCents ?? 0), 0) / 100;
  const starBalance = founding && (await starSwitches()).program ? await balanceOf(driver.id) : null;

  return (
    <StepShell step={driver.legalName ?? undefined}>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="step-title">My pay</h1>
          {founding ? <FoundingBadge n={founding} size="sm" /> : null}
        </div>
        <p className="text-[15px] leading-relaxed text-muted">
          Only you can see this page.{" "}
          <span className="whitespace-nowrap">
            You run <strong className="font-semibold text-fg">{EQUIPMENT[driver.equipment as keyof typeof EQUIPMENT] ?? "not set"}</strong> ·{" "}
            <Link href="/signup/equipment" className="tap">
              Change
            </Link>
          </span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="card p-4">
          <div className="text-[13.5px] text-muted">Weeks uploaded</div>
          <div className="num text-[32px] font-bold text-fg">{rows.filter((r) => r.st.status !== "pending_confirm").length}</div>
        </div>
        <div className="card p-4">
          <div className="text-[13.5px] text-muted">Take-home counted</div>
          <div className="num text-[32px] font-bold text-fg">{formatUsd(total)}</div>
        </div>
      </div>

      {starBalance !== null ? (
        <Link href="/stars" className="card flex items-center justify-between gap-3 px-4 py-3.5 text-fg no-underline">
          <span className="text-[15px] font-semibold">Your stars</span>
          <span className="flex items-center gap-3 text-[15px]">
            <Stars n={starBalance} />
            <span className="text-muted">See the gear</span>
          </span>
        </Link>
      ) : null}

      <ul className="card flex flex-col px-4 py-1">
        {rows.length === 0 ? <li className="py-4 text-[15px] text-muted">No statements yet. Your first one takes about 30 seconds.</li> : null}
        {rows.map(({ st, carrier }) => {
          const [label, color] = STATUS[st.status] ?? [st.status, "text-muted"];
          const href = st.status === "pending_confirm" ? `/upload/${st.id}/confirm` : `/upload/${st.id}/result`;
          return (
            <li key={st.id} className="border-b border-line last:border-0">
              <Link href={href} className="flex items-center justify-between gap-3 py-3.5 text-fg no-underline">
                <div className="flex flex-col gap-0.5">
                  <div className="text-[15px] font-semibold">{carrier?.legalName ?? st.carrierNameOnStatement ?? "Unknown carrier"}</div>
                  <div className="text-[13px] text-muted">{st.payPeriodEnd ? `Week ending ${weekEnding(st.payPeriodEnd)}` : "Pay week not read"}</div>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <div className="font-bold">{st.netCents == null ? "—" : formatUsd(st.netCents / 100)}</div>
                  <div className={`text-[13px] font-semibold ${color}`}>{label}</div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="flex-1" />
      <Link href="/upload" className="btn-primary w-full">
        Upload this week
      </Link>
      <form action={logout}>
        <button className="min-h-11 w-full text-[15px] text-muted underline underline-offset-4">Log out</button>
      </form>
    </StepShell>
  );
}

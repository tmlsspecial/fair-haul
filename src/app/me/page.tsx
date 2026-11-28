import { FoundingBadge } from "@/components/founding-badge";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { getSession } from "@/lib/session";
import { EQUIPMENT, getDriver, getDriverStatements, foundingNumber } from "@/lib/data";
import { formatUsd } from "@/lib/stats";
import { logout } from "../signup/actions";

export const metadata = { title: "My pay" };

const STATUS: Record<string, [string, string]> = {
  verified: ["Counted", "text-good"],
  flagged: ["In review", "text-action"],
  rejected: ["Not counted", "text-bad"],
  pending_confirm: ["Needs your OK", "text-muted"],
};

export default async function MePage() {
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (!driver) redirect("/signup");
  const rows = await getDriverStatements(driver.id);
  const founding = await foundingNumber(driver);
  const counted = rows.filter((r) => r.st.status === "verified" && r.st.netCents != null);
  const total = counted.reduce((s, r) => s + (r.st.netCents ?? 0), 0) / 100;

  return (
    <StepShell step={driver.legalName ?? undefined}>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-[38px] font-extrabold tracking-[-0.005em] text-brand">My pay</h1>
          {founding ? <FoundingBadge n={founding} size="sm" /> : null}
        </div>
        <p className="text-[15px] text-muted">
          Only you can see this page. You run: <strong className="text-fg">{EQUIPMENT[driver.equipment as keyof typeof EQUIPMENT] ?? "not set"}</strong> ·{" "}
          <Link href="/signup/equipment">Change</Link>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="card p-4">
          <div className="text-[13px] text-muted">Weeks uploaded</div>
          <div className="num text-[32px] font-bold text-brand">{rows.filter((r) => r.st.status !== "pending_confirm").length}</div>
        </div>
        <div className="card p-4">
          <div className="text-[13px] text-muted">Take-home counted</div>
          <div className="num text-[32px] font-bold text-brand">{formatUsd(total)}</div>
        </div>
      </div>

      <ul className="card flex flex-col px-4 py-1">
        {rows.length === 0 ? <li className="py-4 text-sm text-muted">No statements yet.</li> : null}
        {rows.map(({ st, carrier }) => {
          const [label, color] = STATUS[st.status] ?? [st.status, "text-muted"];
          const href = st.status === "pending_confirm" ? `/upload/${st.id}/confirm` : `/upload/${st.id}/result`;
          return (
            <li key={st.id} className="border-b border-line last:border-0">
              <Link href={href} className="flex items-center justify-between gap-3 py-3.5 text-fg no-underline">
                <div className="flex flex-col gap-0.5">
                  <div className="text-[15px] font-semibold">{carrier?.legalName ?? st.carrierNameOnStatement ?? "Unknown carrier"}</div>
                  <div className="text-xs text-muted">Week ending {st.payPeriodEnd ?? "—"}</div>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <div className="font-bold">{st.netCents == null ? "—" : formatUsd(st.netCents / 100)}</div>
                  <div className={`text-xs font-semibold ${color}`}>{label}</div>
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
        <button className="w-full text-sm text-muted underline">Log out</button>
      </form>
    </StepShell>
  );
}

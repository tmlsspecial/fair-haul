import Link from "next/link";
import { RankBadge } from "@/components/rank-badge";
import { CountUp } from "@/components/gsap";
import { InviteDrivers } from "@/components/invite-drivers";
import { notFound, redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { RangeBar } from "@/components/range-bar";
import { getSession } from "@/lib/session";
import { equipmentText, PAY_TYPES, US_STATES, getCarrierProfile, getComparisonForStatement } from "@/lib/data";
import { RULES } from "@/lib/rankings";
import { formatUsd } from "@/lib/stats";

export const metadata = { title: "How your pay compares" };

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session.driverId) redirect("/signup");

  const data = await getComparisonForStatement(id);
  if (!data || data.statement.driverId !== session.driverId) notFound();
  if (data.statement.status === "pending_confirm") redirect(`/upload/${id}/confirm`);
  const { statement: st, carrier, comparison: cmp } = data;

  const net = (st.netCents ?? 0) / 100;
  const cpm = st.miles ? net / st.miles : null;
  const profile = carrier ? await getCarrierProfile(carrier.dot, st.equipment) : null;
  const inReview = st.status === "flagged";

  const scopeLabel = cmp
    ? [
        cmp.scope.state ? US_STATES[cmp.scope.state] ?? cmp.scope.state : "Nationwide",
        equipmentText(cmp.scope.equipment).replace(/^./, (c) => c.toUpperCase()),
        cmp.scope.payType ? PAY_TYPES[cmp.scope.payType] : "All pay types",
      ].join(" · ")
    : "";
  const diff = cmp ? net - cmp.p50 / 100 : 0;

  return (
    <StepShell>
      {inReview ? (
        <div className="rounded-2xl border border-action/25 bg-action-soft px-4 py-3 text-sm">
          This statement gets a quick manual check before it counts in the rankings. Your comparison below is ready now.
        </div>
      ) : null}

      <div className="relative isolate flex flex-col gap-1.5 overflow-hidden rounded-[24px] bg-night p-6 text-white shadow-[0_24px_48px_-24px_rgb(14_16_20/0.7)]">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/55">You took home this week</div>
        <div className="num text-[54px] font-extrabold leading-none"><CountUp value={formatUsd(net)} /></div>
        {cpm ? <div className="text-sm text-white/65">{(cpm * 100).toFixed(1)}¢ per mile after deductions</div> : null}
      </div>

      <section className="card flex flex-col gap-3 p-5">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-[17px] font-bold text-brand">Drivers like you</h2>
          <div className="text-[13px] text-muted">{cmp ? scopeLabel : "Not enough drivers yet"}</div>
        </div>
        {cmp ? (
          <>
            <RangeBar low={cmp.p10 / 100} high={cmp.p90 / 100} median={cmp.p50 / 100} you={net} />
            <p className="text-sm leading-relaxed">
              You&apos;re{" "}
              <span className="font-bold text-action">
                {formatUsd(Math.abs(diff))} {diff >= 0 ? "above" : "below"}
              </span>{" "}
              the middle driver. Top 25% clear <span className="font-bold">{formatUsd(cmp.p75 / 100)}+</span>.
            </p>
            <div className="text-xs text-muted">From {cmp.n} verified drivers, last {RULES.windowWeeks} weeks</div>
          </>
        ) : (
          <p className="text-sm leading-relaxed text-muted">
            You&apos;re early. Your comparison unlocks once {RULES.minPeersForComparison} drivers who haul like you have reported. Every upload gets
            you there faster, and so does sending this to a driver you know.
          </p>
        )}
      </section>

      {carrier ? (
        <section className="card flex flex-col gap-3 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <Link href={`/carriers/${carrier.dot}`} className="text-[15px] font-semibold text-fg">
              {carrier.legalName}
            </Link>
            {profile?.nationalRank ? <RankBadge rank={profile.nationalRank} /> : null}
          </div>
          {profile?.nationalRank && profile.categoryRanks ? (
            <>
              <div className="text-[13px] text-muted">of {profile.nationalTotal} ranked carriers nationwide</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  [profile.categoryRanks.pay_accuracy, "Pay accuracy"],
                  [profile.categoryRanks.home_time, "Home time"],
                  [profile.categoryRanks.take_home, "Take-home"],
                ].map(([rank, label]) => (
                  <div key={label} className="flex flex-col gap-0.5 rounded-2xl bg-card-2 p-3">
                    <div className="num text-xl font-bold text-brand">#{rank}</div>
                    <div className="text-xs text-muted">{label}</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-[13px] leading-relaxed text-muted">
              Not ranked yet. Carriers need {RULES.minStatements}+ statements from {RULES.minDrivers}+ drivers. So far:{" "}
              {profile?.agg?.statementCount ?? 0} statements from {profile?.agg?.driverCount ?? 0} drivers.
            </div>
          )}
        </section>
      ) : null}

      {carrier ? <InviteDrivers carrier={carrier.legalName} have={Math.max(profile?.agg?.driverCount ?? 1, 1)} need={RULES.minDrivers} /> : null}

      <div className="flex-1" />
      <div className="flex flex-col gap-2.5">
        <Link href="/rankings" className="btn-primary w-full">
          See who pays more
        </Link>
        <Link href="/upload" className="btn-secondary w-full">
          Upload another week
        </Link>
      </div>
    </StepShell>
  );
}

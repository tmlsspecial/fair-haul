import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { RangeBar } from "@/components/range-bar";
import { getSession } from "@/lib/session";
import { EQUIPMENT, PAY_TYPES, US_STATES, getCarrierProfile, getComparisonForStatement } from "@/lib/data";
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
        EQUIPMENT[cmp.scope.equipment as keyof typeof EQUIPMENT] ?? cmp.scope.equipment,
        cmp.scope.payType ? PAY_TYPES[cmp.scope.payType] : "All pay types",
      ].join(" · ")
    : "";
  const diff = cmp ? net - cmp.p50 / 100 : 0;

  return (
    <StepShell>
      {inReview ? (
        <div className="rounded-xl border border-action/30 bg-action-soft px-4 py-3 text-sm">
          This statement gets a quick manual check before it counts in the rankings. Your comparison below is ready now.
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <div className="text-sm text-muted">You took home this week</div>
        <div className="font-display text-5xl font-bold leading-none">{formatUsd(net)}</div>
        {cpm ? <div className="text-sm text-muted">{(cpm * 100).toFixed(1)}¢ per mile after deductions</div> : null}
      </div>

      <section className="card flex flex-col gap-2.5 p-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[15px] font-semibold">Drivers like you</h2>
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
            We need at least {RULES.minPeersForComparison} drivers like you before we can compare fairly. Upload again next week and invite a
            driver buddy. Every statement makes this better.
          </p>
        )}
      </section>

      {carrier ? (
        <section className="card flex flex-col gap-3 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <Link href={`/carriers/${carrier.dot}`} className="text-[15px] font-semibold text-fg">
              {carrier.legalName}
            </Link>
            {profile?.nationalRank ? <div className="font-display text-2xl font-bold">#{profile.nationalRank}</div> : null}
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
                  <div key={label} className="flex flex-col gap-0.5 rounded-[10px] bg-card-2 p-2.5">
                    <div className="text-lg font-bold">#{rank}</div>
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

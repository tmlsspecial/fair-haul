import Link from "next/link";
import { RankBadge } from "@/components/rank-badge";
import { CountUp } from "@/components/gsap";
import { InviteDrivers } from "@/components/invite-drivers";
import { notFound, redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { RangeBar } from "@/components/range-bar";
import { getSession } from "@/lib/session";
import { equipmentText, PAY_TYPES, US_STATES, getCarrierProfile, getComparisonForStatement, getDriver } from "@/lib/data";
import { StarsEarned } from "@/components/stars";
import { STARS, nextLine } from "@/lib/stars";
import { balanceOf, starSwitches, statementStars, storeProducts } from "@/lib/star-program";
import { RULES } from "@/lib/rankings";
import { formatUsd, plural } from "@/lib/stats";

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
  const counted = profile?.agg?.statementCount ?? 0;

  const scopeLabel = cmp
    ? [
        cmp.scope.state ? US_STATES[cmp.scope.state] ?? cmp.scope.state : "Nationwide",
        equipmentText(cmp.scope.equipment).replace(/^./, (c) => c.toUpperCase()),
        cmp.scope.payType ? PAY_TYPES[cmp.scope.payType] : "All pay types",
      ].join(" · ")
    : "";
  const diff = cmp ? net - cmp.p50 / 100 : 0;

  // Founding drivers see what this statement earned them, while the star program is on.
  const member = (await starSwitches()).program ? await getDriver(session.driverId) : null;
  const starInfo = member?.foundingNumber
    ? await Promise.all([statementStars(st.id), balanceOf(member.id), storeProducts()]).then(([result, balance, gear]) => ({ result, balance, next: nextLine(balance, gear) }))
    : null;

  return (
    <StepShell>
      <h1 className="sr-only">How your pay compares</h1>
      {inReview ? (
        <div className="rounded-2xl border border-action/25 bg-action-soft px-4 py-3 text-sm">
          This statement gets a quick manual check before it counts in the rankings. Your comparison below is ready now.
        </div>
      ) : null}

      <div className="relative isolate flex flex-col gap-1.5 overflow-hidden rounded-[24px] bg-fg p-6 text-inv shadow-[0_24px_48px_-24px_var(--shadow)]">
        <div className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-inv/70">You took home this week</div>
        <div className="num text-[54px] font-extrabold leading-none"><CountUp value={formatUsd(net)} /></div>
        {cpm ? <div className="text-[15px] text-inv/70">{(cpm * 100).toFixed(1)}¢ per mile after deductions</div> : null}
      </div>

      <section className="card flex flex-col gap-3 p-5">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-[19px] font-bold text-fg">Drivers like you</h2>
          <div className="text-[14px] text-muted">{cmp ? scopeLabel : "Not enough drivers yet"}</div>
        </div>
        {cmp ? (
          <>
            <RangeBar low={cmp.p10 / 100} high={cmp.p90 / 100} median={cmp.p50 / 100} you={net} />
            <p className="text-[15px] leading-relaxed">
              You&apos;re{" "}
              <span className="font-bold text-action">
                {formatUsd(Math.abs(diff))} {diff >= 0 ? "above" : "below"}
              </span>{" "}
              the middle driver. Top 25% clear <span className="font-bold">{formatUsd(cmp.p75 / 100)}+</span>.
            </p>
            <div className="text-[13px] text-muted">From {plural(cmp.n, "verified driver")}, last {RULES.windowWeeks} weeks</div>
          </>
        ) : (
          <p className="text-[15px] leading-relaxed text-muted">
            You&apos;re early. Your comparison unlocks once {RULES.minPeersForComparison} drivers who haul like you have reported. Every upload gets
            you there faster, and so does sending this to a driver you know.
          </p>
        )}
      </section>

      {carrier ? (
        <section className="card flex flex-col gap-3 p-5">
          <h2 className="min-w-0">
            <Link href={`/carriers/${carrier.dot}`} className="font-display text-[19px] font-bold leading-tight text-fg underline decoration-line-2 underline-offset-4 hover:decoration-fg">
              {carrier.legalName}
            </Link>
          </h2>
          {profile?.nationalRank && profile.categoryRanks ? (
            <>
              <div className="flex items-center gap-2.5 text-[14px] text-muted">
                <RankBadge rank={profile.nationalRank} size="sm" />
                <span>
                  of {profile.nationalTotal} ranked {equipmentText(profile.equipment)} carriers nationwide
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  [profile.categoryRanks.pay_accuracy, "Pay accuracy"],
                  [profile.categoryRanks.home_time, "Home time"],
                  [profile.categoryRanks.take_home, "Take-home"],
                ].map(([rank, label]) => (
                  <div key={label} className="flex flex-col gap-0.5 rounded-2xl bg-card-2 p-3">
                    <div className="num text-xl font-bold text-fg">#{rank}</div>
                    <div className="text-[13px] text-muted">{label}</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-[14px] leading-relaxed text-muted">
              Not ranked yet. A carrier needs {RULES.minStatements} statements from {RULES.minDrivers} different drivers.{" "}
              {counted > 0
                ? `So far: ${plural(counted, "statement")} from ${plural(profile?.agg?.driverCount ?? 0, "driver")}.`
                : inReview
                  ? "Yours counts as soon as it's been checked."
                  : `None from the last ${RULES.windowWeeks} weeks yet.`}
            </div>
          )}
        </section>
      ) : null}

      {starInfo ? <StarsEarned result={starInfo.result} balance={starInfo.balance} perStatement={STARS.perStatement} next={starInfo.next} /> : null}

      {carrier ? (
        <InviteDrivers
          inviteCode={starInfo ? member?.inviteCode ?? null : null}
          carrier={carrier.legalName}
          drivers={Math.max(profile?.agg?.driverCount ?? 1, 1)}
          needDrivers={RULES.minDrivers}
          statements={counted}
          needStatements={RULES.minStatements}
          weeks={RULES.windowWeeks}
          ranked={Boolean(profile?.nationalRank)}
        />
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

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { CheckIcon, LockIcon } from "@/components/icons";
import { driverHasVerifiedStatement, getCarrierProfile, equipmentText, PAY_TYPES, US_STATES } from "@/lib/data";
import { getSession } from "@/lib/session";
import { RULES } from "@/lib/rankings";
import { formatUsd, roundMoney } from "@/lib/stats";

type Props = { params: Promise<{ dot: string }> };

export async function generateMetadata({ params }: Props) {
  const p = await getCarrierProfile((await params).dot);
  return { title: p ? `${p.carrier.legalName} driver pay` : "Carrier not found" };
}

const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v * 100)}%`);

export default async function CarrierPage({ params }: Props) {
  const { dot } = await params;
  const p = await getCarrierProfile(dot.replace(/\D/g, ""));
  if (!p) notFound();
  const session = await getSession();
  const unlocked = await driverHasVerifiedStatement(session.driverId);
  const { carrier, agg } = p;
  const ranked = p.nationalRank != null;
  const stateName = carrier.state ? US_STATES[carrier.state] ?? carrier.state : null;
  const signedIn = Boolean(session.driverId);
  // Logged-out visitors go straight to sign-up instead of a locked page.
  if (!signedIn) redirect("/signup?unlock=carrier");
  const uploadHref = signedIn ? "/upload" : "/signup";

  const stats = [
    ["Median take-home", agg && unlocked ? `${formatUsd(roundMoney(agg.medianTakeHomeCents))}` : null, "/wk", p.categoryRanks ? `#${p.categoryRanks.take_home} in take-home` : null],
    ["Pay as promised", pct(agg?.payAccuracy), "", p.categoryRanks ? `#${p.categoryRanks.pay_accuracy} in pay accuracy` : null],
    ["Home time honored", pct(agg?.homeTime), "", p.categoryRanks ? `#${p.categoryRanks.home_time} in home time` : null],
    ["Detention paid", pct(agg?.detentionPay), "", agg?.ratingDrivers ? `${agg.ratingDrivers} drivers answered` : null],
    ["Layovers paid", pct(agg?.layoverPay), "", agg?.ratingDrivers ? `${agg.ratingDrivers} drivers answered` : null],
    ["Equipment", pct(agg?.equipment), "", agg?.ratingDrivers ? `rated good · ${agg.ratingDrivers} drivers answered` : null],
  ] as const;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[1200px] flex-col gap-7 px-6 pb-[72px] pt-9">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href="/rankings" className="text-muted">
            National rankings
          </Link>
          {carrier.state ? (
            <>
              {" / "}
              <Link href={`/rankings?state=${carrier.state}`} className="text-muted">
                {stateName}
              </Link>
            </>
          ) : null}
          {" / "}
          {carrier.legalName}
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-2.5">
            <span className="eyebrow">Carrier profile</span>
            <h1 className="font-display text-[clamp(44px,7vw,72px)] font-extrabold leading-[0.98] tracking-[-0.005em] text-brand">{carrier.legalName}</h1>
            <div className="font-mono text-[13px] tracking-wide text-muted">
              USDOT {carrier.dot}
              {carrier.city || stateName ? ` · ${[carrier.city, stateName].filter(Boolean).join(", ")}` : ""}
              {carrier.authorityActive === true ? " · Authority active" : carrier.authorityActive === false ? " · Authority not active" : ""}
              {carrier.isDemo ? " · Demo data" : ""}
            </div>
            {signedIn && agg ? (
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-good-soft px-3 py-1 text-[13px] font-semibold text-good">
                <CheckIcon />
                {agg.statementCount} verified statements from {agg.driverCount} drivers · last {RULES.windowWeeks} weeks
              </div>
            ) : null}
          </div>
          {signedIn && ranked ? (
            <div className="flex flex-wrap gap-3">
              <div className="grain relative isolate flex flex-col gap-1 overflow-hidden rounded-[22px] bg-night px-6 py-5 text-white shadow-[0_24px_48px_-24px_rgb(14_16_20/0.7)]">
                <div aria-hidden="true" className="absolute -right-10 -top-10 -z-10 h-32 w-32 rounded-full bg-coral/35 blur-2xl" />
                <div className="num text-[48px] font-extrabold leading-none">#{p.nationalRank}</div>
                <div className="text-sm text-white/70">of {p.nationalTotal} nationwide · {equipmentText(p.equipment)}</div>
              </div>
              {p.stateRank ? (
                <div className="card flex flex-col gap-1 px-6 py-5">
                  <div className="num text-[48px] font-extrabold leading-none text-brand">#{p.stateRank}</div>
                  <div className="text-sm text-soft">
                    of {p.stateTotal} in {stateName}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {!signedIn ? (
          <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
            <div className="flex h-12 w-12 animate-pulse-ring items-center justify-center rounded-full bg-action-soft">
              <LockIcon color="#B5490A" size={22} />
            </div>
            <h2 className="font-display text-2xl font-bold text-brand">See what {carrier.legalName} really pays</h2>
            <p className="max-w-[480px] text-[15px] leading-normal text-muted">
              Rank, take-home pay, and whether they pay what they promise. For verified drivers only. Sign up free with your phone and CDL in about a
              minute.
            </p>
            <Link href="/signup" className="btn-primary mt-1">
              Sign up free to unlock
            </Link>
            <div className="flex items-center gap-1.5 text-[13px] text-muted">
              <CheckIcon color="#15803D" size={14} /> Your name is never shown to anyone
            </div>
          </div>
        ) : !ranked ? (
          <div className="card flex flex-col gap-2 p-6">
            <h2 className="text-lg font-bold">Not ranked yet</h2>
            <p className="text-[15px] leading-normal text-muted">
              Carriers need {RULES.minStatements}+ verified statements from {RULES.minDrivers}+ different drivers in the last {RULES.windowWeeks} weeks.
              So far: {agg?.statementCount ?? 0} statements from {agg?.driverCount ?? 0} drivers.
            </p>
            <Link href={uploadHref} className="btn-primary mt-2 self-start">
              Drive here? Upload a settlement
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {stats.map(([label, value, unit, sub]) => (
                <div key={label} className="card card-hover flex flex-col gap-2 p-5">
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">{label}</div>
                  {value == null ? (
                    <Link href="/upload" className="flex items-center gap-1.5 py-1.5 text-[15px] font-semibold text-action">
                      <LockIcon size={16} color="#B5490A" /> Upload to see
                    </Link>
                  ) : (
                    <div className="num text-[32px] font-bold leading-tight text-brand">
                      {value}
                      {unit ? <span className="text-base font-medium text-muted"> {unit}</span> : null}
                    </div>
                  )}
                  {sub ? <div className="text-[13px] text-muted">{sub}</div> : null}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-5">
              <section className="card relative flex min-w-0 flex-[999_1_560px] flex-col gap-5 p-7">
                <h2 className="font-display text-[26px] font-bold tracking-tight text-brand">Pay by driver type</h2>
                <div className="relative min-h-[220px]">
                <div className={`overflow-x-auto ${unlocked ? "" : "pointer-events-none select-none blur-[6px]"}`} aria-hidden={!unlocked}>
                  <table className="w-full min-w-[480px] border-collapse text-[15px]">
                    <thead>
                      <tr className="text-left font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                        <th scope="col" className="py-2.5 font-semibold">Pay type</th>
                        <th scope="col" className="py-2.5 font-semibold">Middle 50% take-home</th>
                        <th scope="col" className="py-2.5 font-semibold">Median</th>
                        <th scope="col" className="py-2.5 font-semibold">Drivers</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.bands.map((b) => (
                        <tr key={b.payType} className="border-t border-line">
                          <td className="py-3.5 font-semibold">{PAY_TYPES[b.payType] ?? b.payType}</td>
                          {b.shown && unlocked ? (
                            <>
                              <td className="py-3.5">
                                {formatUsd(roundMoney(b.p25Cents!))} – {formatUsd(roundMoney(b.p75Cents!))}
                              </td>
                              <td className="py-3.5"><span className="num rounded-full bg-good-soft px-2.5 py-1 font-bold text-good">{formatUsd(roundMoney(b.medianCents!))}</span></td>
                            </>
                          ) : (
                            <>
                              <td className="py-3.5 text-muted">{b.shown ? "$•,••• – $•,•••" : `Needs ${RULES.minDriversPerPayType}+ drivers to show`}</td>
                              <td className="py-3.5 text-muted">—</td>
                            </>
                          )}
                          <td className="py-3.5 text-muted">{b.driverCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!unlocked ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-card/80 text-center backdrop-blur-[2px]">
                    <LockIcon color="#B5490A" size={24} />
                    <div className="max-w-[340px] text-[15px] font-semibold">Upload one settlement to unlock pay ranges for every carrier.</div>
                    <Link href={uploadHref} className="btn-primary !min-h-11">
                      Unlock with an upload
                    </Link>
                  </div>
                ) : null}
                </div>
                <p className="text-[13px] leading-normal text-muted">
                  Take-home is net pay after every deduction on the statement. Ranges, not exact figures, so no single driver can be identified.
                </p>
              </section>

              <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
                <div className="grain relative isolate flex flex-col gap-3 overflow-hidden rounded-[22px] bg-night p-7 text-white shadow-[0_24px_48px_-24px_rgb(14_16_20/0.7)]">
                  <div aria-hidden="true" className="absolute -bottom-16 -right-12 -z-10 h-44 w-44 rounded-full bg-coral/30 blur-3xl" />
                  <h2 className="font-display text-[22px] font-bold tracking-tight">Drive for {carrier.legalName}?</h2>
                  <p className="text-[15px] leading-normal text-white/65">Upload a settlement to see your own comparison and add your voice to their rating.</p>
                  <Link href={uploadHref} className="btn-primary !min-h-12">
                    Upload settlement
                  </Link>
                </div>
                <div className="flex flex-col gap-2.5 rounded-[22px] border border-line bg-card-2/70 p-6">
                  <h2 className="font-display text-[17px] font-bold text-brand">Carrier response</h2>
                  <p className="text-sm leading-normal text-muted">
                    {carrier.claimed
                      ? "This carrier has claimed its profile."
                      : "This carrier hasn't claimed its profile yet. Carriers will be able to reply to ratings and post open jobs. They can never edit or remove a verified statement."}
                  </p>
                  <Link href="/for-carriers" className="text-sm font-semibold">
                    Are you {carrier.legalName}? Get notified when profiles open
                  </Link>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

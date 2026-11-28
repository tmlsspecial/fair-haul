import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { CheckIcon, LockIcon } from "@/components/icons";
import { driverHasVerifiedStatement, getCarrierProfile, equipmentText, PAY_TYPES, US_STATES } from "@/lib/data";
import { getSession } from "@/lib/session";
import { RULES } from "@/lib/rankings";
import { formatUsd, plural, roundMoney } from "@/lib/stats";

type Props = { params: Promise<{ dot: string }> };

export async function generateMetadata({ params }: Props) {
  const p = await getCarrierProfile((await params).dot);
  return { title: p ? `${p.carrier.legalName} driver pay` : "Carrier not found" };
}

const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v * 100)}%`);

export default async function CarrierPage({ params }: Props) {
  const { dot } = await params;
  const session = await getSession();
  // Logged-out visitors go straight to sign-up, before anything about the carrier is looked up.
  if (!session.driverId) redirect("/signup?unlock=carrier");
  const p = await getCarrierProfile(dot.replace(/\D/g, ""));
  if (!p) notFound();
  const unlocked = await driverHasVerifiedStatement(session.driverId);
  const { carrier, agg } = p;
  const ranked = p.nationalRank != null;
  const stateName = carrier.state ? US_STATES[carrier.state] ?? carrier.state : null;
  const uploadHref = "/upload";

  const stats = [
    ["Median take-home", agg && unlocked ? `${formatUsd(roundMoney(agg.medianTakeHomeCents))}` : null, "/wk", p.categoryRanks ? `#${p.categoryRanks.take_home} in take-home` : null],
    ["Pay as promised", pct(agg?.payAccuracy), "", p.categoryRanks ? `#${p.categoryRanks.pay_accuracy} in pay accuracy` : null],
    ["Home time honored", pct(agg?.homeTime), "", p.categoryRanks ? `#${p.categoryRanks.home_time} in home time` : null],
    ["Detention paid", pct(agg?.detentionPay), "", agg?.ratingDrivers ? `${plural(agg.ratingDrivers, "driver")} answered` : null],
    ["Layovers paid", pct(agg?.layoverPay), "", agg?.ratingDrivers ? `${plural(agg.ratingDrivers, "driver")} answered` : null],
    ["Equipment", pct(agg?.equipment), "", agg?.ratingDrivers ? `rated good · ${plural(agg.ratingDrivers, "driver")} answered` : null],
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
          <div className="flex min-w-0 flex-col gap-3">
            {/* Long legal names are common ("... TRANSPORTATION SERVICES LLC"), so the size starts smaller on a phone and long words may break. */}
            <h1 className="font-display text-[clamp(34px,7vw,72px)] leading-[1] text-fg [overflow-wrap:anywhere]">{carrier.legalName}</h1>
            <div className="text-[14px] text-muted">
              USDOT {carrier.dot}
              {carrier.city || stateName ? ` · ${[carrier.city, stateName].filter(Boolean).join(", ")}` : ""}
              {carrier.authorityActive === true ? " · Authority active" : carrier.authorityActive === false ? " · Authority not active" : ""}
              {carrier.isDemo ? " · Demo data" : ""}
            </div>
            {agg ? (
              <div className="flex w-fit items-start gap-2 rounded-[12px] bg-good-soft px-3 py-1.5 text-[14px] font-semibold leading-snug text-good">
                <CheckIcon className="mt-[3px] flex-none" />
                <span>
                  {plural(agg.statementCount, "verified statement")} from {plural(agg.driverCount, "driver")} · last {RULES.windowWeeks} weeks
                </span>
              </div>
            ) : null}
          </div>
          {ranked ? (
            <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap">
              <div className="relative isolate flex flex-col gap-1 overflow-hidden rounded-[22px] bg-fg px-5 py-5 text-inv shadow-[0_24px_48px_-24px_var(--shadow)] sm:px-6">
                <div className="num text-[48px] font-extrabold leading-none">#{p.nationalRank}</div>
                <div className="text-[14px] leading-snug text-inv/70">of {p.nationalTotal} nationwide · {equipmentText(p.equipment)}</div>
              </div>
              {p.stateRank ? (
                <div className="card flex flex-col gap-1 px-5 py-5 sm:px-6">
                  <div className="num text-[48px] font-extrabold leading-none text-fg">#{p.stateRank}</div>
                  <div className="text-[14px] leading-snug text-soft">
                    of {p.stateTotal} in {stateName}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {!ranked ? (
          <div className="card flex flex-col gap-2 p-6">
            <h2 className="font-display text-[22px] font-bold text-fg">Not ranked yet</h2>
            <p className="max-w-[640px] text-[16px] leading-relaxed text-muted">
              A carrier needs {RULES.minStatements} verified statements from {RULES.minDrivers} different drivers in the last {RULES.windowWeeks} weeks.{" "}
              {agg?.statementCount
                ? `So far: ${plural(agg.statementCount, "statement")} from ${plural(agg.driverCount, "driver")}.`
                : "None have counted yet."}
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
                  <div className="text-[13.5px] leading-tight text-muted">{label}</div>
                  {value == null ? (
                    <Link href="/upload" className="flex items-center gap-1.5 py-1.5 text-[15px] font-semibold text-action">
                      <LockIcon size={16} /> Upload to see
                    </Link>
                  ) : (
                    <div className="num whitespace-nowrap text-[clamp(26px,7vw,32px)] font-bold leading-tight text-fg">
                      {value}
                      {unit ? <span className="text-[15px] font-medium text-muted"> {unit}</span> : null}
                    </div>
                  )}
                  {sub ? <div className="text-[13px] text-muted">{sub}</div> : null}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-5">
              <section className="card relative flex min-w-0 flex-[999_1_560px] flex-col gap-5 p-7">
                <h2 className="font-display text-[26px] font-bold text-fg">Pay by driver type</h2>
                <div className="relative min-h-[220px]">
                <div className={unlocked ? "" : "pointer-events-none select-none blur-[6px]"} aria-hidden={!unlocked}>
                  {/* Phone: one row per pay type with the median in view (the table needs 480px). */}
                  <ul className="flex flex-col divide-y divide-line md:hidden">
                    {p.bands.map((b) => (
                      <li key={b.payType} className="flex items-center justify-between gap-3 py-3.5">
                        <div className="min-w-0">
                          <div className="text-[16px] font-semibold">{PAY_TYPES[b.payType] ?? b.payType}</div>
                          <div className="text-[13.5px] leading-snug text-muted">
                            {b.shown && unlocked
                              ? `Middle half ${formatUsd(roundMoney(b.p25Cents!))} – ${formatUsd(roundMoney(b.p75Cents!))} · ${plural(b.driverCount, "driver")}`
                              : b.shown
                                ? `${plural(b.driverCount, "driver")}`
                                : `${plural(b.driverCount, "driver")} so far, shows at ${RULES.minDriversPerPayType}`}
                          </div>
                        </div>
                        {b.shown && unlocked ? (
                          <span className="num flex-none rounded-full bg-good-soft px-3 py-1 text-[16px] font-bold text-good">
                            {formatUsd(roundMoney(b.medianCents!))}
                            <span className="sr-only"> median</span>
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[480px] border-collapse text-[15px]">
                      <thead>
                        <tr className="text-left text-[12px] uppercase tracking-[0.08em] text-muted">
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
                </div>
                {!unlocked ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-card/80 text-center backdrop-blur-[2px]">
                    <LockIcon size={24} />
                    <div className="max-w-[340px] text-[15px] font-semibold">Upload one settlement to unlock pay ranges for every carrier.</div>
                    <Link href={uploadHref} className="btn-primary !min-h-11">
                      Unlock with an upload
                    </Link>
                  </div>
                ) : null}
                </div>
                <p className="text-[13.5px] leading-relaxed text-muted">
                  Take-home is net pay after every deduction on the statement. Ranges, not exact figures, so no single driver can be identified.
                </p>
              </section>

              <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
                <div className="relative isolate flex flex-col gap-3 overflow-hidden rounded-[22px] bg-fg p-7 text-inv shadow-[0_24px_48px_-24px_var(--shadow)]">
                  <h2 className="font-display text-[22px] font-bold leading-tight">Drive for {carrier.legalName}?</h2>
                  <p className="text-[15px] leading-normal text-inv/70">Upload a settlement to see your own comparison and add your voice to their rating.</p>
                  <Link href={uploadHref} className="btn-primary !min-h-12">
                    Upload settlement
                  </Link>
                </div>
                <div className="flex flex-col gap-2.5 rounded-[22px] border border-line bg-card-2/70 p-6">
                  <h2 className="font-display text-[19px] font-bold text-fg">Carrier response</h2>
                  <p className="text-[15px] leading-normal text-muted">
                    {carrier.claimed
                      ? "This carrier has claimed its profile."
                      : "This carrier hasn't claimed its profile yet. Carriers will be able to reply to ratings and post open jobs. They can never edit or remove a verified statement."}
                  </p>
                  <Link href="/for-carriers" className="text-[15px] font-semibold underline decoration-line-2 underline-offset-4 hover:decoration-fg">
                    Are you {carrier.legalName}? See what&apos;s coming for carriers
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

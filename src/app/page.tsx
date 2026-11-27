import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { LockedRankings, RankingsHeader, RankingsTable } from "@/components/rankings";
import { CheckIcon, UploadIcon } from "@/components/icons";
import { PaySnapshotSection } from "@/components/pay-snapshot";
import { StateMap } from "@/components/state-map";
import { driverHasVerifiedStatement, EQUIPMENT, EQUIPMENT_KEYS, getDriver, getPublicStats, getRankings, US_STATES, type Equipment } from "@/lib/data";
import { RULES } from "@/lib/rankings";
import { stateShapes, MAP_VIEWBOX } from "@/lib/us-map";
import { getSession } from "@/lib/session";
import { rankingParams, rankingTitle } from "@/lib/params";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getSession();
  const signedIn = Boolean(session.driverId);
  const sp = await searchParams;
  const [driver, hasUploaded] = await Promise.all([getDriver(session.driverId), driverHasVerifiedStatement(session.driverId)]);
  // Signed-in drivers see their own equipment by default.
  const myEquipment = (driver?.equipment as Equipment | null) ?? "dry_van";
  const { state, equipment, sort } = rankingParams({ ...sp, equipment: sp.equipment ?? myEquipment });
  // Logged-out visitors get no ranking data at all, not even hidden in the page.
  const [rankings, allStats] = await Promise.all([
    signedIn ? getRankings({ state, equipment, sort }) : null,
    Promise.all(EQUIPMENT_KEYS.map((e) => getPublicStats({ equipment: e, includeCarriers: signedIn, includeCarrierPay: hasUploaded, includeStatePay: signedIn }))),
  ]);
  const statsByEquipment = Object.fromEntries(EQUIPMENT_KEYS.map((e, i) => [e, allStats[i].states]));
  const snapshot = allStats[EQUIPMENT_KEYS.indexOf(myEquipment)].snapshot;
  const qs = new URLSearchParams({ ...(state ? { state } : {}), ...(equipment !== myEquipment ? { equipment } : {}), ...(sort !== "overall" ? { sort } : {}) }).toString();

  return (
    <>
      <SiteHeader />
      <main>
        <section className="bg-brand text-white">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 pb-20 pt-16">
            <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
              <div className="text-[13px] font-bold tracking-[0.12em] text-gold-bright">REAL SETTLEMENTS · VERIFIED DRIVERS</div>
              <h1 className="font-display text-[clamp(40px,7vw,64px)] font-bold leading-[1.02]">See what drivers really take home.</h1>
              <p className="max-w-[560px] text-[19px] leading-normal text-white/80">
                Not the job ad. Not the recruiter&apos;s promise. Real pay from real settlement statements, after every deduction.
              </p>
              <form role="search" action="/search" className="flex max-w-[580px] flex-wrap gap-2.5">
                <label htmlFor="q" className="sr-only">
                  Search a carrier or DOT number
                </label>
                <input id="q" name="q" placeholder="Search a carrier or DOT number" className="field min-w-0 flex-[1_1_280px] !min-h-14 !border-transparent" />
                <button className="btn-primary !min-h-14 !bg-gold-bright !text-brand hover:!bg-coral-hover">Look up pay</button>
              </form>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/85">
                {["CDL-verified drivers", "Your name never shown", "Ads never change rankings"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <CheckIcon color="#A9BFD4" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-[18px] rounded-[20px] bg-card p-7 text-fg shadow-2xl">
              <div className="font-display text-[22px] font-bold text-brand">How does your pay stack up?</div>
              <Link
                href={signedIn ? "/upload" : "/signup"}
                className="flex flex-col items-center gap-3 rounded-[14px] border-2 border-dashed border-line-2 bg-card-2 px-5 py-9 text-center text-fg no-underline hover:border-action hover:text-fg"
              >
                <UploadIcon color="#B8443E" />
                <span className="text-base font-semibold">{signedIn ? "Upload your settlement" : "Sign up free, then upload"}</span>
                <span className="text-sm text-muted">PDF, photo or screenshot · 30 seconds</span>
                <span className="btn-primary !min-h-12 !rounded-[10px] !text-[15px]">{signedIn ? "Upload now" : "Get started"}</span>
              </Link>
              <div className="text-[13px] leading-normal text-muted">Upload one statement to unlock full pay comparisons for every carrier.</div>
            </div>
          </div>
        </section>

        <PaySnapshotSection s={snapshot} signedIn={signedIn} equipmentLabel={EQUIPMENT[myEquipment]} />

        <section id="rankings" className="scroll-mt-20">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-[72px]">
            <RankingsHeader
              title={rankingTitle(state, equipment)}
              state={state}
              equipment={equipment}
              sort={sort}
              statesWithData={rankings?.statesWithData ?? new Set()}
              basePath="/"
              locked={!signedIn}
            />
            {rankings ? (
              <>
                <RankingsTable rows={rankings.rows} limit={5} showState={!state} showPay={hasUploaded} />
                {rankings.totalRanked > 5 ? (
                  <Link href={`/rankings${qs ? "?" + qs : ""}`} className="self-start text-[15px] font-semibold">
                    See all {rankings.totalRanked} ranked carriers
                  </Link>
                ) : null}
              </>
            ) : (
              <LockedRankings />
            )}
          </div>
        </section>

        <section id="map" className="scroll-mt-20 border-t border-line bg-card">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-[72px]">
            <div className="flex flex-col gap-2">
              <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold leading-tight text-brand">Driver pay by state</h2>
              <p className="text-[15px] text-muted">Pick your equipment, then tap a state to see what drivers there typically take home and who pays the most.</p>
            </div>
            <StateMap
              shapes={stateShapes()}
              viewBox={MAP_VIEWBOX}
              statsByEquipment={statsByEquipment}
              equipmentOptions={EQUIPMENT_KEYS.map((e) => ({ value: e, label: EQUIPMENT[e] }))}
              defaultEquipment={myEquipment}
              canSeeCarrierPay={hasUploaded}
              names={US_STATES}
              signedIn={signedIn}
              minDrivers={RULES.minDriversPublic}
            />
          </div>
        </section>

        <section id="how" className="scroll-mt-20 border-y border-line bg-card-2">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-20">
            <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold text-brand">Real data, verified three ways</h2>
            <div className="flex flex-wrap gap-5">
              {[
                ["Verified driver", "Phone code and a CDL photo, once. One account per driver, and the photo is deleted after the check."],
                ["Verified statement", "The name must match the CDL, the math must add up, and duplicates are thrown out."],
                ["Fair ranking", "Every driver counts once. Carriers need 8+ statements from 4+ drivers before they're ranked."],
              ].map(([title, body], i) => (
                <div key={title} className="flex flex-[1_1_300px] flex-col gap-3 rounded-2xl border border-line bg-card p-7">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-mist/45 font-display text-xl font-bold text-brand">{i + 1}</div>
                  <h3 className="text-[19px] font-bold text-brand">{title}</h3>
                  <p className="text-[15px] leading-normal text-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="carriers">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-7 px-6 py-16">
            <div className="flex flex-[1_1_520px] flex-col gap-2.5">
              <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold text-brand">Ranked well? Hire with it.</h2>
              <p className="max-w-[560px] text-[17px] leading-normal text-muted">
                Put your rank in front of verified CDL-A drivers who are comparing pay right now. Pay per application, not per click.
              </p>
            </div>
            <Link href="/for-carriers" className="btn-primary !bg-brand !text-white hover:!bg-brand-2">
              Advertise your rank
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

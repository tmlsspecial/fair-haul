import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { LockedRankings, RankingsHeader, RankingsTable } from "@/components/rankings";
import { ArrowRightIcon, CheckIcon, EyeOffIcon, FileCheckIcon, ScaleIcon, SearchIcon, ShieldCheckIcon, UploadIcon } from "@/components/icons";
import { Reveal, SpotlightCard, StaggerGrid } from "@/components/motion";
import { HeroIntro } from "@/components/gsap";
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

  const marquee = [...EQUIPMENT_KEYS.map((e) => EQUIPMENT[e]), "Every driver counts once", "CDL-verified", "Ads never change rank", "After every deduction"];

  return (
    <>
      <SiteHeader />
      <main>
        {/* HERO */}
        <section className="grain relative isolate overflow-hidden bg-night text-white">
          <div aria-hidden="true" className="bg-grid-dark absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black,transparent)]" />
          <div aria-hidden="true" className="absolute -left-40 -top-40 -z-10 h-[520px] w-[520px] rounded-full bg-coral/20 blur-[120px]" />
          <div aria-hidden="true" className="absolute -right-40 top-20 -z-10 h-[480px] w-[480px] rounded-full bg-mist/20 blur-[120px]" />
          <div className="mx-auto grid max-w-[1200px] items-center gap-14 px-6 pb-24 pt-16 md:pt-24 lg:grid-cols-[1.15fr_0.85fr]">
            <HeroIntro className="flex min-w-0 flex-col gap-7">
              <div data-intro className="inline-flex w-fit items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] py-1.5 pl-2 pr-4 font-mono text-[11px] uppercase tracking-[0.14em] text-white/80 backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-coral" />
                </span>
                Real settlements · verified drivers
              </div>
              <h1 className="font-display text-[clamp(44px,7.4vw,80px)] font-extrabold leading-[0.98] tracking-[-0.04em]">
                See what drivers <span className="text-gradient">really take home.</span>
              </h1>
              <p data-intro className="max-w-[540px] text-[18px] leading-relaxed text-white/70 md:text-[19px]">
                Not the job ad. Not the recruiter&apos;s promise. Real pay from real settlement statements, after every deduction.
              </p>
              <form data-intro role="search" action="/search" className="glass flex max-w-[600px] flex-wrap items-center gap-2 rounded-[20px] p-2">
                <label htmlFor="q" className="sr-only">
                  Search a carrier or DOT number
                </label>
                <div className="relative min-w-0 flex-[1_1_260px]">
                  <SearchIcon size={18} color="#8A93A3" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="q"
                    name="q"
                    placeholder="Search a carrier or DOT number"
                    className="h-14 w-full rounded-[14px] border-0 bg-white pl-11 pr-4 text-[16px] text-fg placeholder:text-[#6b7487] focus:outline-none focus:ring-4 focus:ring-coral/30"
                  />
                </div>
                <button className="btn-primary group !min-h-14 flex-[1_0_auto] sm:flex-none">
                  Look up pay
                  <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
                </button>
              </form>
              <ul data-intro className="flex flex-wrap gap-x-6 gap-y-2.5 text-[14px] text-white/75">
                {["CDL-verified drivers", "Your name never shown", "Ads never change rankings"].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-mist/15">
                      <CheckIcon color="#A9BFD4" size={12} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </HeroIntro>

            <Reveal delay={0.12} className="relative">
              <div aria-hidden="true" className="absolute -inset-6 -z-10 rounded-[36px] bg-gradient-to-br from-coral/25 via-transparent to-mist/20 blur-2xl" />
              <div className="glass relative flex flex-col gap-5 rounded-[28px] p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <div className="font-display text-[22px] font-bold tracking-tight">How does your pay stack up?</div>
                </div>
                <Link
                  href={signedIn ? "/upload" : "/signup"}
                  className="group flex flex-col items-center gap-3 rounded-[20px] border border-dashed border-white/25 bg-white/[0.04] px-5 py-10 text-center text-white no-underline transition-colors hover:border-coral/70 hover:bg-white/[0.07] hover:text-white"
                >
                  <span className="flex h-16 w-16 animate-float items-center justify-center rounded-2xl bg-gradient-to-b from-[#ffa69e] to-coral text-ink shadow-[0_16px_36px_-12px_rgb(242_124_115/0.8)]">
                    <UploadIcon size={30} color="#0E1014" />
                  </span>
                  <span className="mt-1 text-[17px] font-semibold">{signedIn ? "Upload your settlement" : "Sign up free, then upload"}</span>
                  <span className="text-[14px] text-white/60">PDF, photo or screenshot · 30 seconds</span>
                  <span className="btn-primary mt-2 !min-h-12 !rounded-full !px-6 !text-[15px]">{signedIn ? "Upload now" : "Get started"}</span>
                </Link>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    ["01", "Verify CDL"],
                    ["02", "Upload stub"],
                    ["03", "Compare pay"],
                  ].map(([n, t]) => (
                    <div key={n} className="rounded-2xl border border-white/10 bg-white/[0.03] px-2 py-3">
                      <div className="font-mono text-[11px] text-coral">{n}</div>
                      <div className="mt-0.5 text-[13px] font-medium text-white/80">{t}</div>
                    </div>
                  ))}
                </div>
                <div className="text-[13px] leading-normal text-white/55">Upload one statement to unlock full pay comparisons for every carrier.</div>
              </div>
            </Reveal>
          </div>

          {/* Marquee strip */}
          <div className="relative border-t border-white/10 bg-white/[0.02] py-4 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
            <div className="flex w-max animate-marquee gap-10 pr-10 font-mono text-[12px] uppercase tracking-[0.18em] text-white/45" aria-hidden="true">
              {[...marquee, ...marquee].map((t, i) => (
                <span key={i} className="flex items-center gap-10 whitespace-nowrap">
                  {t}
                  <span className="h-1 w-1 rounded-full bg-coral/70" />
                </span>
              ))}
            </div>
          </div>
        </section>

        <PaySnapshotSection s={snapshot} signedIn={signedIn} equipmentLabel={EQUIPMENT[myEquipment]} />

        {/* RANKINGS */}
        <section id="rankings" className="scroll-mt-20 border-y border-line bg-card">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-24">
            <Reveal>
              <RankingsHeader
                title={rankingTitle(state, equipment)}
                state={state}
                equipment={equipment}
                sort={sort}
                statesWithData={rankings?.statesWithData ?? new Set()}
                basePath="/"
                locked={!signedIn}
              />
            </Reveal>
            {rankings ? (
              <>
                <RankingsTable rows={rankings.rows} limit={5} showState={!state} showPay={hasUploaded} />
                {rankings.totalRanked > 5 ? (
                  <Link href={`/rankings${qs ? "?" + qs : ""}`} className="btn-secondary group self-start !rounded-full">
                    See all {rankings.totalRanked} ranked carriers
                    <ArrowRightIcon size={15} className="transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ) : null}
              </>
            ) : (
              <LockedRankings />
            )}
          </div>
        </section>

        {/* MAP */}
        <section id="map" className="scroll-mt-20 bg-page">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-24">
            <Reveal className="flex flex-col gap-3">
              <span className="eyebrow">Pay map</span>
              <h2 className="section-title">Driver pay by state</h2>
              <p className="max-w-[620px] text-[16px] leading-relaxed text-muted">Pick your equipment, then tap a state to see what drivers there typically take home and who pays the most.</p>
            </Reveal>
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

        {/* HOW IT WORKS */}
        <section id="how" className="grain relative isolate scroll-mt-20 overflow-hidden bg-night text-white">
          <div aria-hidden="true" className="bg-grid-dark absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          <div aria-hidden="true" className="absolute left-1/2 top-0 -z-10 h-72 w-[700px] -translate-x-1/2 rounded-full bg-coral/15 blur-[110px]" />
          <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 py-24">
            <Reveal className="flex flex-col gap-3">
              <span className="eyebrow !text-coral">How it works</span>
              <h2 className="section-title !text-white">Real data, verified three ways</h2>
            </Reveal>
            <StaggerGrid className="grid auto-rows-[minmax(190px,auto)] gap-4 md:grid-cols-3">
              {[
                { icon: <ShieldCheckIcon size={20} />, title: "Verified driver", body: "Phone code and a CDL photo, once. One account per driver, and the photo is deleted after the check.", span: "md:col-span-2" },
                { icon: <FileCheckIcon size={20} />, title: "Verified statement", body: "The name must match the CDL, the math must add up, and duplicates are thrown out.", span: "" },
                { icon: <ScaleIcon size={20} />, title: "Fair ranking", body: "Every driver counts once. Carriers need 8+ statements from 4+ drivers before they're ranked.", span: "" },
                { icon: <EyeOffIcon size={20} />, title: "Your name stays private", body: "Carriers never see who uploaded. We keep the numbers, not your files: settlements and CDL photos aren't stored.", span: "md:col-span-2" },
              ].map((c, i) => (
                <SpotlightCard key={c.title} dark className={`justify-between gap-6 p-7 ${c.span}`}>
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-coral">{c.icon}</span>
                    <span className="font-mono text-[12px] text-white/35">0{i + 1}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <h3 className="font-display text-[22px] font-bold tracking-tight">{c.title}</h3>
                    <p className="max-w-[460px] text-[15px] leading-relaxed text-white/60">{c.body}</p>
                  </div>
                </SpotlightCard>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* CARRIERS */}
        <section id="carriers" className="bg-page">
          <div className="mx-auto max-w-[1200px] px-6 py-24">
            <Reveal>
              <div className="relative isolate flex flex-wrap items-center justify-between gap-8 overflow-hidden rounded-[32px] border border-line bg-card p-8 shadow-[0_30px_60px_-36px_rgb(35_39_46/0.4)] sm:p-12">
                <div aria-hidden="true" className="absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-coral/20 blur-3xl" />
                <div aria-hidden="true" className="absolute -bottom-24 right-40 -z-10 h-64 w-64 rounded-full bg-mist/40 blur-3xl" />
                <div className="flex flex-[1_1_480px] flex-col gap-3">
                  <span className="eyebrow">For carriers</span>
                  <h2 className="section-title">Ranked well? Hire with it.</h2>
                  <p className="max-w-[560px] text-[17px] leading-relaxed text-muted">
                    Put your rank in front of verified CDL-A drivers who are comparing pay right now. Pay per application, not per click.
                  </p>
                </div>
                <Link href="/for-carriers" className="btn-dark group">
                  Advertise your rank
                  <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

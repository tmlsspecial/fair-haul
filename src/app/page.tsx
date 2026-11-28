import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { LockedRankings, RankingsHeader, RankingsTable } from "@/components/rankings";
import { ArrowRightIcon, CheckIcon, LockIcon, EyeOffIcon, FileCheckIcon, ScaleIcon, SearchIcon, ShieldCheckIcon, UploadIcon } from "@/components/icons";
import { Reveal, SpotlightCard, StaggerGrid } from "@/components/motion";
import { HeroIntro } from "@/components/gsap";
import { SettlementDemo } from "@/components/settlement-demo";
import { HighwayScroll } from "@/components/truck";
import { PaySnapshotSection } from "@/components/pay-snapshot";
import { StateMap } from "@/components/state-map";
import { driverHasVerifiedStatement, verifiedDriverCount, FOUNDING_LIMIT, EQUIPMENT, EQUIPMENT_KEYS, getDriver, getPublicStats, getRankings, US_STATES, type Equipment } from "@/lib/data";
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
  const foundingLeft = Math.max(FOUNDING_LIMIT - (await verifiedDriverCount()), 0);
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
      <SiteHeader overlay />
      <main>
        {/* HERO */}
        <section className="night-light relative isolate overflow-hidden text-white">
          <div className="mx-auto grid max-w-[1200px] items-center gap-14 px-6 pb-24 pt-[120px] md:pt-[150px] lg:grid-cols-[1.15fr_0.85fr]">
            <HeroIntro className="flex min-w-0 flex-col gap-7">
              <div data-intro className="inline-flex w-fit items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] py-1.5 pl-2 pr-4 font-mono text-[11px] uppercase tracking-[0.14em] text-white/80 backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-coral" />
                </span>
                {foundingLeft > 0 ? `${foundingLeft.toLocaleString()} Founding Driver spots left` : "Real pay from real settlements"}
              </div>
              <h1 className="font-display text-[clamp(52px,6.6vw,88px)] font-extrabold leading-[0.95] tracking-[-0.005em]">
                <span className="sm:whitespace-nowrap">Recruiters promise.</span> <span className="text-gradient sm:whitespace-nowrap">Settlements prove.</span>
              </h1>
              <p data-intro className="max-w-[540px] text-[18px] leading-relaxed text-white/70 md:text-[19px]">
                Upload one settlement and see how your take-home stacks up in 30 seconds. Then find out{" "}
                <span className="font-semibold text-white">which carriers actually pay the most.</span>
              </p>
              <form data-intro role="search" action="/search" className="glass flex max-w-[600px] flex-wrap items-center gap-2 rounded-[20px] p-2">
                <label htmlFor="q" className="sr-only">
                  Search a carrier or DOT number
                </label>
                <div className="relative min-w-0 flex-[1_1_260px]">
                  <SearchIcon size={18} color="#8593A6" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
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
              {!signedIn ? (
                <p data-intro className="-mt-4 flex items-center gap-1.5 pl-1 text-[13px] text-white/55">
                  <LockIcon size={13} color="currentColor" />
                  <span>
                    You must{" "}
                    <Link href="/signup" className="font-semibold !text-white/80 underline decoration-white/30 underline-offset-2 hover:!text-white">
                      log in
                    </Link>{" "}
                    to search carriers. Signing up is free.
                  </span>
                </p>
              ) : null}
              <ul data-intro className="flex flex-wrap gap-x-6 gap-y-2.5 text-[14px] text-white/75">
                {["Verified CDL drivers only", "Your name is never shown", "Carriers can't pay to rank"].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-mist/15">
                      <CheckIcon color="#9FB4CC" size={12} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </HeroIntro>

            <Reveal delay={0.12} className="relative">
              <div className="glass relative flex flex-col gap-5 rounded-[28px] p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <div className="font-display text-[24px] font-bold tracking-tight">Are you getting paid fair?</div>
                </div>
                <SettlementDemo />
                <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group w-full">
                  <UploadIcon size={18} color="#08101C" />
                  {signedIn ? "Check my pay" : "Check my pay, free"}
                </Link>
                <div className="-mt-1 text-center text-[13px] leading-normal text-white/55">Snap a photo of your settlement · 30 seconds</div>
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
              <h2 className="section-title">What drivers take home, state by state</h2>
              <p className="max-w-[620px] text-[16px] leading-relaxed text-muted">Pick what you pull, then tap a state to see typical weekly take-home and the three carriers paying the most there.</p>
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
        <section id="how" className="night-light relative isolate scroll-mt-20 overflow-hidden text-white">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 py-24">
            <Reveal className="flex flex-col gap-3">
              <span className="eyebrow !text-coral">How it works</span>
              <h2 className="section-title !text-white">Why drivers trust these numbers</h2>
            </Reveal>
            <HighwayScroll />
            <StaggerGrid className="grid auto-rows-[minmax(190px,auto)] gap-4 md:grid-cols-3">
              {[
                { icon: <ShieldCheckIcon size={20} />, title: "Verified driver", body: "Every account is a real driver: a phone code and a CDL photo, checked once. The photo is deleted right after.", span: "md:col-span-2" },
                { icon: <FileCheckIcon size={20} />, title: "Verified statement", body: "The name on the statement has to match the CDL and the math has to add up. Duplicates get thrown out.", span: "" },
                { icon: <ScaleIcon size={20} />, title: "Fair ranking", body: "One driver, one vote. A carrier needs 8 statements from 4 different drivers before it can be ranked.", span: "" },
                { icon: <EyeOffIcon size={20} />, title: "Your carrier never finds out", body: "Nobody sees who uploaded. We keep the numbers and delete the files, so your settlement and CDL photo are never stored.", span: "md:col-span-2" },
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
                <div className="flex flex-[1_1_480px] flex-col gap-3">
                  <span className="eyebrow">For carriers</span>
                  <h2 className="section-title">Ranked well? Hire with it.</h2>
                  <p className="max-w-[560px] text-[17px] leading-relaxed text-muted">
                    Put your rank in front of verified drivers who are comparing pay right now. You pay per application, never per click.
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

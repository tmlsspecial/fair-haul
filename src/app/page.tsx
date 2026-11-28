import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { LockedRankings, RankingsHeader, RankingsTable } from "@/components/rankings";
import { ArrowRightIcon, EyeOffIcon, FileCheckIcon, LockIcon, ScaleIcon, SearchIcon, ShieldCheckIcon } from "@/components/icons";
import { Reveal, SpotlightCard, StaggerGrid } from "@/components/motion";
import { HeroIntro } from "@/components/gsap";
import { HeroStage } from "@/components/hero-stage";
import { JobAdVsSettlements, PrivacyReceipt, FinalCta } from "@/components/home-sections";
import { Faq } from "@/components/faq";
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

  const faq = [
    {
      q: "Will my carrier find out I uploaded?",
      a: <>No. Your name, your phone number and which statements are yours are never shown to anyone. Carriers only see totals and ranges from {RULES.minDrivers} or more drivers.</>,
    },
    {
      q: "Why do you need a photo of my CDL?",
      a: <>So every account is a real driver and nobody can post fake pay. We read the printed name, class, state and expiration date, then delete the photo. There is no face scan and your license number is never saved.</>,
    },
    {
      q: "My settlement has my address and other personal info on it. Is that safe?",
      a: <>The file is read once to pull out the pay numbers, then deleted. We keep the numbers listed in the section above, nothing else from the page.</>,
    },
    {
      q: "Can a carrier pay to rank higher?",
      a: <>No. Rankings come only from verified settlements, one vote per driver. When carriers advertise jobs, the ad is labeled as an ad and their rank stays exactly where the drivers put it.</>,
    },
    {
      q: "What does it cost?",
      a: <>Nothing for drivers. FAIR HAUL makes its money from carriers that want to hire, never from drivers.</>,
    },
    {
      q: "What counts as a settlement statement?",
      a: <>The weekly pay sheet your carrier gives you: a PDF, a photo or a screenshot. It needs to show your name, the pay period and your pay. Company drivers, percentage drivers and owner-operators can all upload.</>,
    },
  ];

  return (
    <>
      <SiteHeader />
      <main>
        {/* HERO — centered statement, then the product stage showing exactly what happens to a settlement. */}
        <section className="hero-cool relative overflow-hidden">
          <div className="mx-auto flex max-w-[1200px] flex-col items-center px-5 pb-16 pt-14 text-center sm:px-6 md:pt-20">
            <HeroIntro className="flex flex-col items-center gap-6">
              <div data-intro className="inline-flex items-center gap-2.5 rounded-full border border-line bg-card py-1.5 pl-2.5 pr-4 text-[14px] font-medium text-soft shadow-[0_1px_2px_rgb(8_16_28/0.05)]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-coral" />
                </span>
                {foundingLeft > 0 ? (
                  <span>
                    <strong className="font-semibold text-fg">{foundingLeft.toLocaleString()}</strong> Founding Driver spots left
                  </span>
                ) : (
                  "Real pay from real settlements"
                )}
              </div>
              <h1 className="max-w-[980px] font-display text-[clamp(50px,8.4vw,104px)] font-extrabold leading-[0.92] tracking-[-0.005em] text-brand">
                Know the <span className="text-gradient-light">real pay</span> before you sign on.
              </h1>
              <p data-intro className="max-w-[640px] text-[18px] leading-relaxed text-muted md:text-[20px]">
                Verified drivers upload their settlement statements, and every carrier gets ranked by what drivers actually take home. Add yours in
                30 seconds and see where you stand.
              </p>
              <div data-intro className="flex flex-wrap items-center justify-center gap-3">
                <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group !min-h-14 !rounded-2xl !px-7 !text-[17px]">
                  {signedIn ? "Upload my settlement" : "Compare my pay"}
                  <ArrowRightIcon size={17} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link href="#privacy" className="btn-secondary !min-h-14 !rounded-2xl !px-6 !text-[16px]">
                  <LockIcon size={16} /> What happens to my data
                </Link>
              </div>
              <p data-intro className="text-[14px] text-muted">Free for drivers. Your name is never shown to anyone.</p>
            </HeroIntro>

            <Reveal delay={0.15} className="mt-14 w-full text-left">
              <HeroStage />
            </Reveal>

            <ul className="mt-8 grid w-full grid-cols-2 gap-x-6 gap-y-4 text-left md:grid-cols-4">
              {[
                [<ShieldCheckIcon key="a" size={20} />, "CDL-verified drivers only"],
                [<EyeOffIcon key="b" size={20} />, "Your name is never shown"],
                [<FileCheckIcon key="c" size={20} />, "Files deleted after reading"],
                [<ScaleIcon key="d" size={20} />, "Carriers can't pay to rank"],
              ].map(([icon, t], i) => (
                <li key={i} className="flex items-center gap-3 text-[15px] font-medium text-soft">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-action shadow-[0_1px_2px_rgb(8_16_28/0.06)] ring-1 ring-line">{icon}</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <JobAdVsSettlements />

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
            <form role="search" action="/search" className="flex max-w-[560px] flex-wrap items-center gap-2">
              <label htmlFor="q" className="sr-only">
                Look up a carrier by name or USDOT number
              </label>
              <div className="relative min-w-0 flex-[1_1_260px]">
                <SearchIcon size={18} color="#8593A6" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
                <input id="q" name="q" placeholder="Look up a carrier or USDOT number" className="field !pl-11" />
              </div>
              <button className="btn-dark">Look up pay</button>
              {!signedIn ? <p className="basis-full pl-1 text-[13px] text-muted">You need to log in to look up a carrier.</p> : null}
            </form>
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

        <PrivacyReceipt />

        {/* HOW IT WORKS */}
        <section id="how" className="scroll-mt-20 bg-page">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 py-24">
            <Reveal className="flex flex-col gap-3">
              <span className="eyebrow">How it works</span>
              <h2 className="section-title">Three steps. About two minutes, once.</h2>
            </Reveal>
            <HighwayScroll light />
            <StaggerGrid className="grid gap-4 md:grid-cols-3">
              {[
                ["Verify you're a driver", "A text code and a photo of your CDL. You only do this once, and it takes about a minute."],
                ["Upload a settlement", "Snap your weekly settlement. We read the numbers, check the math and delete the file."],
                ["See where you stand", "Your take-home next to drivers who haul what you haul, and which carriers pay the most."],
              ].map(([title, body], i) => (
                <SpotlightCard key={title} className="gap-4 p-7">
                  <span className="num flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-[20px] font-bold text-white">{i + 1}</span>
                  <h3 className="font-display text-[26px] font-bold leading-tight text-brand">{title}</h3>
                  <p className="text-[16px] leading-relaxed text-muted">{body}</p>
                </SpotlightCard>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-line bg-card">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-6 py-24 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal className="flex flex-col gap-3">
              <span className="eyebrow">Questions</span>
              <h2 className="section-title">What drivers ask before they upload</h2>
              <p className="text-[16px] leading-relaxed text-muted">Something else on your mind? Every answer here is how the site actually works today.</p>
            </Reveal>
            <Faq items={faq} />
          </div>
        </section>

        <div className="border-t border-line bg-page pt-24">
          <FinalCta foundingLeft={foundingLeft} signedIn={signedIn} />
        </div>

        {/* CARRIERS */}
        <section id="carriers" className="bg-page">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-10">
            <p className="text-[16px] text-muted">
              <strong className="font-semibold text-fg">Run a carrier that pays well?</strong> Put your rank in front of drivers comparing pay right now.
            </p>
            <Link href="/for-carriers" className="group inline-flex items-center gap-1.5 text-[15px] font-semibold">
              Advertise your rank <ArrowRightIcon size={15} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

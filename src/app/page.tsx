import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { LockedRankings, RankingsHeader, RankingsTable } from "@/components/rankings";
import { ArrowRightIcon, SearchIcon } from "@/components/icons";
import { Reveal } from "@/components/motion";
import { HeroIntro } from "@/components/gsap";
import { SettlementDemo } from "@/components/settlement-demo";
import { JobAdVsSettlements, HowItWorks, PrivacyReceipt, FinalCta } from "@/components/home-sections";
import { Faq } from "@/components/faq";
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
        {/* HERO — one promise, one action, and the product doing its job next to it. */}
        <section className="bg-page">
          <div className="mx-auto grid max-w-[1120px] items-center gap-14 px-6 pb-24 pt-14 md:pt-20 lg:grid-cols-[minmax(0,1fr)_400px]">
            <HeroIntro className="flex flex-col items-start gap-7">
              <p data-intro className="flex items-center gap-2 text-[15px] font-medium text-muted">
                <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                {foundingLeft > 0 ? `${foundingLeft.toLocaleString()} Founding Driver spots left` : "Real pay from real settlements"}
              </p>
              <h1 className="hero-title">
                Know the <span className="accent-word whitespace-nowrap">real pay</span> before you sign on.
              </h1>
              <p data-intro className="max-w-[520px] text-[19px] leading-relaxed text-muted">
                Carriers ranked by what verified drivers actually take home, straight from their settlement statements.
              </p>
              <div data-intro className="flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group !min-h-14 !px-7 !text-[17px]">
                  {signedIn ? "Upload my settlement" : "Compare my pay"}
                  <ArrowRightIcon size={17} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link href="#privacy" className="text-[16px] font-semibold !text-fg underline decoration-line-2 underline-offset-4 hover:decoration-fg">
                  What happens to my data
                </Link>
              </div>
              <p data-intro className="text-[14px] text-muted">Takes 30 seconds. Your name is never shown.</p>
            </HeroIntro>
            <Reveal delay={0.15} className="mx-auto w-full max-w-[420px]">
              <SettlementDemo />
            </Reveal>
          </div>
        </section>

        <JobAdVsSettlements />

        <PaySnapshotSection s={snapshot} signedIn={signedIn} equipmentLabel={EQUIPMENT[myEquipment]} />

        {/* RANKINGS */}
        <section id="rankings" className="scroll-mt-20 border-y border-line bg-card">
          <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-6 py-24">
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
                <SearchIcon size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                <input id="q" name="q" placeholder="Look up a carrier or USDOT number" className="field !pl-11" />
              </div>
              <button className="btn-dark">Look up pay</button>
              {!signedIn ? <p className="basis-full pl-1 text-[14px] text-muted">You need to log in to look up a carrier.</p> : null}
            </form>
            {rankings ? (
              <>
                <RankingsTable rows={rankings.rows} limit={5} showState={!state} showPay={hasUploaded} />
                {rankings.totalRanked > 5 ? (
                  <Link href={`/rankings${qs ? "?" + qs : ""}`} className="btn-secondary group self-start">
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
          <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-6 py-24">
            <Reveal className="flex max-w-[700px] flex-col gap-3">
              <h2 className="section-title">What drivers take home, state by state</h2>
              <p className="text-[17px] leading-relaxed text-muted">Pick what you pull, then tap a state for typical weekly take-home and the three carriers paying the most there.</p>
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

        <HowItWorks />

        <PrivacyReceipt />

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 bg-card">
          <div className="mx-auto grid max-w-[1120px] gap-10 px-6 py-24 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal className="flex flex-col gap-3">
              <h2 className="section-title">What drivers ask before they upload</h2>
            </Reveal>
            <Faq items={faq} />
          </div>
        </section>

        <FinalCta foundingLeft={foundingLeft} signedIn={signedIn} />
      </main>
      <SiteFooter />
    </>
  );
}

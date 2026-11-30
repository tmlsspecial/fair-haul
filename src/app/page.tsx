import Link from "next/link";
import { spotsLeft, starSwitches } from "@/lib/star-program";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { ExitSign } from "@/components/rankings";
import { ArrowRightIcon, LockIcon, SearchIcon } from "@/components/icons";
import { HeroIntro } from "@/components/gsap";
import { SettlementPaper } from "@/components/settlement-paper";
import { HowItWorks, PrivacySection, FoundingSection } from "@/components/home-sections";
import { Faq } from "@/components/faq";
import { StateMap } from "@/components/state-map";
import { driverHasVerifiedStatement, EQUIPMENT, EQUIPMENT_KEYS, equipmentText, getDriver, getPublicStats, getRankings, US_STATES, type Equipment } from "@/lib/data";
import { RULES } from "@/lib/rankings";
import { RUN_BY_CARRIER } from "@/lib/legal";
import { stateShapes, MAP_VIEWBOX } from "@/lib/us-map";
import { getSession } from "@/lib/session";

export default async function Home() {
  const session = await getSession();
  const signedIn = Boolean(session.driverId);
  const [driver, hasUploaded] = await Promise.all([getDriver(session.driverId), driverHasVerifiedStatement(session.driverId)]);
  // Signed-in drivers see their own equipment by default.
  const myEquipment = (driver?.equipment as Equipment | null) ?? "dry_van";
  const foundingLeft = await spotsLeft(); // the same count the Stars page and the owner page show
  // Logged-out visitors get no ranking data at all, not even hidden in the page.
  const [rankings, allStats] = await Promise.all([
    signedIn ? getRankings({ state: null, equipment: myEquipment, sort: "take_home" }) : null,
    Promise.all(EQUIPMENT_KEYS.map((e) => getPublicStats({ equipment: e, includeCarriers: signedIn, includeCarrierPay: hasUploaded, includeStatePay: signedIn }))),
  ]);
  const statsByEquipment = Object.fromEntries(EQUIPMENT_KEYS.map((e, i) => [e, allStats[i].states]));
  // Has any carrier made the board for this equipment? Logged-out pages only ever get this yes/no, never the carriers.
  const anyRanked = (rankings ?? (await getRankings({ state: null, equipment: myEquipment, sort: "take_home" }))).totalRanked > 0;
  const runText = equipmentText(myEquipment);
  const runLabel = runText.charAt(0).toUpperCase() + runText.slice(1);

  const faq = [
    {
      q: "Will my carrier find out I uploaded?",
      a: (
        <>
          No. Your name, your phone number and which statements are yours are never shown to anyone. Carriers see only rounded figures for their drivers together, and nothing until at least {RULES.minDrivers} drivers have uploaded.
          {RUN_BY_CARRIER ? (
            <>
              {" "}
              The one exception is drivers at the company that runs FAIR HAUL: see <Link href="/privacy#ownership" className="underline decoration-1 underline-offset-4">who runs FAIR HAUL</Link>.
            </>
          ) : null}
        </>
      ),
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
        {/* HERO — the promise every driver has heard, crossed out, and the settlement that settles it. */}
        <section>
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-24 gap-y-16 px-6 pb-24 pt-12 md:pb-28 md:pt-24">
            <HeroIntro className="flex min-w-0 max-w-[620px] flex-[1_1_460px] flex-col items-start gap-7">
              <h1 className="hero-title">
                <span className="mb-[0.2em] block text-[0.62em] text-muted">
                  <span className="strike">“Up to 80¢ a mile.”</span>
                </span>
                <span className="block">Then the first settlement came.</span>
              </h1>
              <p data-intro className="max-w-[520px] text-[clamp(18px,1.5vw,21px)] leading-relaxed text-muted">
                FAIR HAUL ranks carriers by what drivers actually took home, read straight off their settlement statements. Add one of yours and see where your pay stands.
              </p>
              <div data-intro className="flex flex-wrap items-center gap-x-7 gap-y-4">
                <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group !min-h-[62px] !px-7 !text-[19px]">
                  {signedIn ? "Upload my settlement" : "Compare my pay"}
                  <ArrowRightIcon size={19} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link href="#how" className="tap text-[16px] font-bold !text-fg underline decoration-line-2 underline-offset-[5px] hover:decoration-fg">
                  See how we read it
                </Link>
              </div>
              <p data-intro className="font-mono text-[13px] text-muted">
                About 30 seconds. Your name never shows.
              </p>
            </HeroIntro>
            <SettlementPaper />
          </div>
        </section>

        <div className="lane" aria-hidden="true" />

        <HowItWorks />

        {/* RANKINGS — an exit sign with the top three. Names and pay unlock for verified drivers. */}
        <section id="rankings" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-10 px-6 py-24 md:py-28">
            <div className="flex max-w-[720px] flex-col items-center gap-4 text-center">
              <h2 className="section-title">Ranked by what drivers took home.</h2>
              <p className="text-[18px] leading-relaxed text-muted">Every number on the board comes off a verified settlement from the last {RULES.windowWeeks} weeks.</p>
            </div>
            <ExitSign rows={rankings?.rows ?? null} locked={!signedIn} showPay={hasUploaded} equipmentLabel={runLabel} anyRanked={anyRanked} />
            <div className="flex w-full max-w-[820px] flex-wrap gap-6">
              <div className="flex min-w-0 flex-[1_1_340px] flex-col items-start gap-3.5 rounded-[14px] border border-line-2 p-6">
                {!signedIn && !anyRanked ? (
                  // Nothing is ranked yet, so there is nothing to unlock. Ask for the first settlements instead.
                  <>
                    <span className="text-[17px] font-bold leading-snug">Be one of the first to put your carrier on the board.</span>
                    <Link href="/signup" className="btn-primary !min-h-[50px] !text-[16px]">
                      Add my settlement
                    </Link>
                  </>
                ) : !signedIn ? (
                  <>
                    <span className="flex items-center gap-3 text-[17px] font-bold">
                      <LockIcon size={18} /> Names unlock once you verify.
                    </span>
                    <Link href="/signup" className="btn-primary !min-h-[50px] !text-[16px]">
                      Unlock the rankings
                    </Link>
                  </>
                ) : !hasUploaded ? (
                  <>
                    <span className="flex items-center gap-3 text-[17px] font-bold">
                      <LockIcon size={18} /> Pay unlocks after your first upload.
                    </span>
                    <Link href="/upload" className="btn-primary !min-h-[50px] !text-[16px]">
                      Upload my settlement
                    </Link>
                  </>
                ) : (
                  <>
                    <span className="text-[17px] font-bold">
                      {rankings?.totalRanked ? `${rankings.totalRanked} ${runText} carriers ranked so far.` : "The full rankings, by state and run type."}
                    </span>
                    <Link href="/rankings" className="btn-secondary group">
                      See all rankings
                      <ArrowRightIcon size={15} className="transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </>
                )}
              </div>
              <form role="search" action="/search" className="flex min-w-0 flex-[1_1_340px] flex-col gap-2.5 rounded-[14px] border border-line-2 p-6">
                <label htmlFor="q" className="text-[17px] font-bold">
                  Look up a carrier
                </label>
                <div className="flex gap-2.5">
                  <input id="q" name="q" placeholder="Name or USDOT number" className="field !min-h-[50px] min-w-0 flex-1" />
                  <button aria-label="Look up pay" className="flex h-[50px] w-[50px] flex-none items-center justify-center rounded-[var(--radius)] border border-line-2 text-fg transition-colors hover:border-muted">
                    <SearchIcon size={18} />
                  </button>
                </div>
                {!signedIn ? <p className="font-mono text-[12.5px] text-muted">You need to log in to look up a carrier.</p> : null}
              </form>
            </div>
          </div>
        </section>

        {/* MAP */}
        <section id="map" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-6 py-24 md:py-28">
            <div className="flex max-w-[700px] flex-col gap-3">
              <h2 className="section-title">What drivers take home, state by state</h2>
              <p className="text-[17px] leading-relaxed text-muted">Pick what you pull, then tap a state for typical weekly take-home and the three carriers paying the most there.</p>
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

        <PrivacySection />

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto grid max-w-[1120px] gap-10 px-6 py-24 md:py-28 lg:grid-cols-[0.8fr_1.2fr]">
            <h2 className="section-title">What drivers ask before they upload</h2>
            <Faq items={faq} />
          </div>
        </section>

        <FoundingSection foundingLeft={foundingLeft} signedIn={signedIn} starsOn={(await starSwitches()).program} />
      </main>
      <SiteFooter />
    </>
  );
}

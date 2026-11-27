import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { RankingsHeader, RankingsTable } from "@/components/rankings";
import { CheckIcon, UploadIcon } from "@/components/icons";
import { getRankings } from "@/lib/data";
import { getSession } from "@/lib/session";
import { rankingParams, rankingTitle } from "@/lib/params";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { state, equipment, sort } = rankingParams(await searchParams);
  const [{ rows, statesWithData, totalRanked }, session] = await Promise.all([getRankings({ state, equipment, sort }), getSession()]);
  const uploadHref = session.driverId ? "/upload" : "/signup";
  const qs = new URLSearchParams({ ...(state ? { state } : {}), ...(equipment !== "dry_van" ? { equipment } : {}), ...(sort !== "overall" ? { sort } : {}) }).toString();

  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 pb-[72px] pt-20">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
            <div className="text-[13px] font-bold tracking-[0.1em] text-amber">REAL SETTLEMENTS · VERIFIED DRIVERS</div>
            <h1 className="font-display text-[clamp(40px,7vw,64px)] font-bold leading-[1.02]">See what drivers really take home.</h1>
            <p className="max-w-[560px] text-[19px] leading-normal text-muted">
              Not the job ad. Not the recruiter&apos;s promise. Real pay from real settlement statements, after every deduction.
            </p>
            <form role="search" action="/search" className="flex max-w-[580px] flex-wrap gap-2.5">
              <label htmlFor="q" className="sr-only">
                Search a carrier or DOT number
              </label>
              <input id="q" name="q" placeholder="Search a carrier or DOT number" className="field min-w-0 flex-[1_1_280px] !min-h-14" />
              <button className="min-h-14 rounded-xl bg-fg px-6 text-base font-bold text-ink">Look up pay</button>
            </form>
            <div className="flex flex-wrap gap-5 text-sm text-muted">
              {["CDL-verified drivers", "Your name never shown", "Ads never change rankings"].map((t) => (
                <div key={t} className="flex items-center gap-1.5">
                  <CheckIcon color="#4ADE80" />
                  {t}
                </div>
              ))}
            </div>
          </div>

          <div className="card flex min-w-0 flex-[1_1_380px] flex-col gap-[18px] !rounded-[20px] p-7">
            <div className="font-display text-[22px] font-bold">How does your pay stack up?</div>
            <Link
              href={uploadHref}
              className="flex flex-col items-center gap-3 rounded-[14px] border-2 border-dashed border-line-2 px-5 py-9 text-center text-fg no-underline hover:border-amber hover:text-fg"
            >
              <UploadIcon color="#F5A524" />
              <span className="text-base font-semibold">Upload your settlement</span>
              <span className="text-sm text-muted">PDF, photo or screenshot · 30 seconds</span>
              <span className="btn-primary !min-h-12 !rounded-[10px] !text-[15px]">Get started</span>
            </Link>
            <div className="text-[13px] leading-normal text-muted">Upload one statement to unlock full pay comparisons for every carrier.</div>
          </div>
        </section>

        <section id="rankings" className="scroll-mt-4 border-y border-line bg-panel-2">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-[72px]">
            <RankingsHeader title={rankingTitle(state, equipment)} state={state} equipment={equipment} sort={sort} statesWithData={statesWithData} basePath="/" />
            <RankingsTable rows={rows} limit={5} showState={!state} />
            {totalRanked > 5 ? (
              <Link href={`/rankings${qs ? "?" + qs : ""}`} className="self-start text-[15px] font-semibold">
                See all {totalRanked} ranked carriers
              </Link>
            ) : null}
          </div>
        </section>

        <section id="how" className="mx-auto flex max-w-[1200px] scroll-mt-4 flex-col gap-8 px-6 py-20">
          <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold">Real data, verified three ways</h2>
          <div className="flex flex-wrap gap-5">
            {[
              ["Verified driver", "Phone code and a CDL photo, once. One account per driver, and the photo is deleted after the check."],
              ["Verified statement", "The name must match the CDL, the math must add up, and duplicates are thrown out."],
              ["Fair ranking", "Every driver counts once. Carriers need 8+ statements from 4+ drivers before they're ranked."],
            ].map(([title, body], i) => (
              <div key={title} className="card flex flex-[1_1_300px] flex-col gap-3 p-7">
                <div className="font-display text-4xl font-bold text-amber">{i + 1}</div>
                <h3 className="text-[19px] font-bold">{title}</h3>
                <p className="text-[15px] leading-normal text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="carriers" className="bg-amber text-ink">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-7 px-6 py-16">
            <div className="flex flex-[1_1_520px] flex-col gap-2.5">
              <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold">Ranked well? Hire with it.</h2>
              <p className="max-w-[560px] text-[17px] leading-normal">
                Put your rank in front of verified CDL-A drivers who are comparing pay right now. Pay per application, not per click.
              </p>
            </div>
            <Link href="/for-carriers" className="rounded-xl bg-ink px-6 py-4 text-base font-bold text-fg no-underline hover:text-fg">
              Advertise your rank
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

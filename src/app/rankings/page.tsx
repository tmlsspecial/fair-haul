import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { LockedRankings, RankingsHeader, RankingsTable } from "@/components/rankings";
import { driverHasVerifiedStatement, getDriver, getRankings } from "@/lib/data";
import { getSession } from "@/lib/session";
import { rankingParams, rankingTitle } from "@/lib/params";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { state, equipment } = rankingParams(await searchParams);
  return { title: rankingTitle(state, equipment) };
}

export default async function RankingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getSession();
  const signedIn = Boolean(session.driverId);
  const sp = await searchParams;
  const [driver, hasUploaded] = await Promise.all([getDriver(session.driverId), driverHasVerifiedStatement(session.driverId)]);
  const { state, equipment, sort } = rankingParams({ ...sp, equipment: sp.equipment ?? driver?.equipment ?? undefined });
  const rankings = signedIn ? await getRankings({ state, equipment, sort }) : null;
  // Logged out: the page only learns whether anything is ranked yet (a yes/no). No carrier data reaches the browser.
  const anyRanked = signedIn || (await getRankings({ state: null, equipment, sort: "overall" })).totalRanked > 0;

  return (
    <>
      <SiteHeader />
      <main className="relative isolate">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 pb-24 pt-14">
        <RankingsHeader
          title={rankingTitle(state, equipment)}
          state={state}
          equipment={equipment}
          sort={sort}
          statesWithData={rankings?.statesWithData ?? new Set()}
          basePath="/rankings"
          locked={!signedIn}
        />
        {rankings ? <RankingsTable rows={rankings.rows} showState={!state} showPay={hasUploaded} /> : <LockedRankings rows={8} anyRanked={anyRanked} />}
        <p className="max-w-[860px] text-[13px] leading-relaxed text-muted">
          Take-home is net pay after every deduction, rounded to the nearest $5. Each driver counts once, using their own median week. Overall rank
          blends take-home (60%), pay as promised (20%) and home time honored (20%). Advertising never changes a rank.
        </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

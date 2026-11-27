import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { RankingsHeader, RankingsTable } from "@/components/rankings";
import { getRankings } from "@/lib/data";
import { rankingParams, rankingTitle } from "@/lib/params";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { state, equipment } = rankingParams(await searchParams);
  return { title: rankingTitle(state, equipment) };
}

export default async function RankingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { state, equipment, sort } = rankingParams(await searchParams);
  const { rows, statesWithData } = await getRankings({ state, equipment, sort });

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pb-20 pt-12">
        <RankingsHeader title={rankingTitle(state, equipment)} state={state} equipment={equipment} sort={sort} statesWithData={statesWithData} basePath="/rankings" />
        <RankingsTable rows={rows} showState={!state} />
        <p className="text-[13px] leading-relaxed text-muted">
          Take-home is net pay after every deduction, rounded to the nearest $5. Each driver counts once, using their own median week. Overall rank
          blends take-home (60%), pay as promised (20%) and home time honored (20%). Advertising never changes a rank.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}

import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";
import { searchCarriers, US_STATES } from "@/lib/data";
import { findCarrierByDot } from "@/lib/fmcsa";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export const metadata = { title: "Search carriers" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  // Carrier lookups are for signed-up drivers only, same as the rankings.
  if (!(await getSession()).driverId) redirect("/signup?unlock=carrier");
  const q = ((await searchParams).q ?? "").slice(0, 100);
  let results = await searchCarriers(q);
  // A DOT we haven't seen yet: try FMCSA so drivers can still find their carrier.
  const digits = q.replace(/\D/g, "");
  if (results.length === 0 && digits.length >= 5 && digits.length <= 9) {
    const found = await findCarrierByDot(digits);
    if (found.carrier) results = [found.carrier];
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[800px] flex-col gap-6 px-6 pb-20 pt-12">
        <form role="search" action="/search" className="flex flex-wrap gap-2.5">
          <label htmlFor="q" className="sr-only">
            Search a carrier or DOT number
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Search a carrier or DOT number" className="field min-w-0 flex-[1_1_280px]" />
          <button className="btn-dark">Search</button>
        </form>
        {q ? (
          <h1 className="font-display text-[28px] font-bold tracking-tight text-brand">
            {results.length ? `Results for “${q}”` : `No carriers found for “${q}”`}
          </h1>
        ) : null}
        <ul className="flex flex-col gap-2.5">
          {results.map((c) => (
            <li key={c.id}>
              <Link href={`/carriers/${c.dot}`} className="card flex items-center justify-between gap-4 px-5 py-4 text-fg no-underline hover:text-fg">
                <div className="flex flex-col gap-0.5">
                  <div className="font-semibold">{c.legalName}</div>
                  <div className="text-[13px] text-muted">
                    USDOT {c.dot}
                    {c.state ? ` · ${US_STATES[c.state] ?? c.state}` : ""}
                  </div>
                </div>
                <span className="text-sm font-semibold text-action">View pay</span>
              </Link>
            </li>
          ))}
        </ul>
        {q && results.length === 0 ? (
          <p className="text-[15px] text-muted">
            Try the USDOT number from the truck door or your paperwork. If your carrier isn&apos;t here yet, <Link href="/signup">upload a settlement</Link> and
            it&apos;ll be added.
          </p>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}

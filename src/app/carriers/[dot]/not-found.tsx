import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Carrier not found" };

/** A USDOT number we have no record of. Offer another lookup, and the way a carrier gets added. */
export default function CarrierNotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[62dvh] max-w-[760px] flex-col items-start justify-center gap-6 px-6 py-24">
        <h1 className="section-title">We don&apos;t have that carrier yet.</h1>
        <p className="max-w-[540px] text-[18px] leading-relaxed text-muted">
          Check the USDOT number, or look the carrier up by name. A carrier is added the first time one of its drivers uploads a settlement.
        </p>
        <form role="search" action="/search" className="flex w-full max-w-[520px] gap-2.5">
          <label htmlFor="q" className="sr-only">
            Carrier name or USDOT number
          </label>
          <input id="q" name="q" placeholder="Name or USDOT number" className="field min-w-0 flex-1" />
          <button className="btn-primary !px-5">Search</button>
        </form>
        <Link href="/upload" className="tap text-[16px] font-bold !text-fg underline decoration-line-2 underline-offset-[5px] hover:decoration-fg">
          Drive there? Upload a settlement
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}

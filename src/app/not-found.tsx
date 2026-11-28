import Link from "next/link";
import { SiteFooter } from "@/components/site";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Page not found" };

/** Any address that doesn't exist. Before this, drivers got the framework's blank white 404 with no way back. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[62dvh] max-w-[760px] flex-col items-start justify-center gap-6 px-6 py-24">
        <h1 className="section-title">Wrong exit.</h1>
        <p className="max-w-[520px] text-[18px] leading-relaxed text-muted">That page doesn&apos;t exist, or the link you followed is out of date.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className="btn-primary">
            Back to the start
          </Link>
          <Link href="/rankings" className="btn-secondary">
            See the rankings
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

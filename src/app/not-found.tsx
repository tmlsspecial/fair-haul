import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata = { title: "Page not found" };

/** Any address that doesn't exist. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[620px] flex-col items-start justify-center gap-6 px-6 py-24">
      <Link href="/" aria-label="FAIR HAUL home" className="no-underline">
        <Logo />
      </Link>
      <h1 className="section-title">Wrong exit.</h1>
      <p className="max-w-[520px] text-[18px] leading-relaxed text-muted">That page doesn&apos;t exist, or the link you followed is out of date.</p>
      <Link href="/" className="btn-primary">
        Back to the start
      </Link>
    </main>
  );
}

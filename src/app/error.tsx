"use client";

import Link from "next/link";
import { Logo } from "@/components/logo";

/** Shown when a page hits an unexpected error (for example the database is briefly unreachable). */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-start justify-center gap-6 px-6 py-24">
      <Link href="/" aria-label="FAIR HAUL home" className="no-underline">
        <Logo />
      </Link>
      <h1 className="step-title">Something broke on our end.</h1>
      <p className="text-[17px] leading-relaxed text-muted">That one is on us, not you. Try again. If it keeps happening, give it a few minutes.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn-primary">
          Try again
        </button>
        <Link href="/" className="btn-secondary">
          Back to the start
        </Link>
      </div>
    </main>
  );
}

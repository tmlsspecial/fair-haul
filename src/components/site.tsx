import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="bg-brand text-white/80">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-6 pb-14 pt-10 text-sm">
        <div className="flex flex-col gap-3">
          <Logo size="sm" onDark />
          <div>Rankings come only from verified driver statements. Ads never change rank.</div>
        </div>
        <div className="flex gap-6">
          <Link href="/privacy" className="text-white/80 hover:text-white">
            Privacy
          </Link>
          <Link href="/terms" className="text-white/80 hover:text-white">
            Terms
          </Link>
          <Link href="/disputes" className="text-white/80 hover:text-white">
            Carrier disputes
          </Link>
        </div>
      </div>
    </footer>
  );
}

/** Narrow phone-style column used for signup and upload steps. */
export function StepShell({ step, children }: { step?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-page">
      <div className="mx-auto flex min-h-dvh max-w-[440px] flex-col gap-5 px-5 pb-8 pt-6">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="FAIR HAUL home" className="no-underline">
            <Logo size="sm" />
          </Link>
          {step ? <div className="text-[13px] text-muted">{step}</div> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-line bg-card-2 px-3.5 py-3 text-[13px] leading-relaxed text-muted">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#566074" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0">
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function Progress({ total, done }: { total: number; done: number }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-1 rounded-sm ${i < done ? "bg-action" : "bg-line-2"}`} />
      ))}
    </div>
  );
}

export function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-xl border border-bad/30 bg-bad/5 px-4 py-3 text-sm text-bad">
      {message}
    </div>
  );
}

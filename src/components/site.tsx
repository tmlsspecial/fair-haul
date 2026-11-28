import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  const cols: [string, [string, string][]][] = [
    ["Drivers", [["Rankings", "/rankings"], ["Pay map", "/#map"], ["Upload a settlement", "/upload"], ["My pay", "/me"]]],
    ["Carriers", [["Advertise your rank", "/for-carriers"], ["Carrier disputes", "/disputes"]]],
    ["Legal", [["Privacy", "/privacy"], ["Terms", "/terms"]]],
  ];
  return (
    <footer className="relative border-t border-line bg-page text-muted">
      <div className="relative mx-auto flex max-w-[1200px] flex-col gap-12 px-6 pb-10 pt-16">
        <div className="flex flex-wrap justify-between gap-10">
          <div className="flex max-w-[340px] flex-col gap-4">
            <Logo />
            <p className="text-[14px] leading-relaxed text-muted">
              Real take-home pay from verified truck driver settlements. Every driver counts once, and ads never change rank.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-16 gap-y-8">
            {cols.map(([title, links]) => (
              <nav key={title} aria-label={title} className="flex flex-col">
                <div className="mb-1 font-mono text-[12px] uppercase tracking-[0.12em] text-muted md:mb-1.5">{title}</div>
                {/* 44px rows on a phone so each link is easy to hit; tighter on desktop. */}
                {links.map(([label, href]) => (
                  <Link key={href} href={href} className="flex min-h-11 items-center text-[15px] !text-soft no-underline hover:!text-fg md:min-h-0 md:py-1.5 md:text-[14px]">
                    {label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
        </div>
        <div className="h-px bg-line" />
        <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[12.5px] text-muted">
          <span>© {new Date().getFullYear()} FAIR HAUL</span>
          <span>Rankings come only from verified driver statements. Ads never change rank.</span>
        </div>
      </div>
    </footer>
  );
}

/** Narrow phone-style column used for signup and upload steps. */
export function StepShell({ step, children }: { step?: string; children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-page">
      <div className="relative mx-auto flex min-h-dvh max-w-[460px] flex-col gap-5 px-5 pb-10 pt-6">
        <header className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="FAIR HAUL home" className="no-underline">
            <Logo size="sm" />
          </Link>
          {step ? (
            <div className="min-w-0 truncate rounded-full border border-line bg-card px-3 py-1 text-[12px] uppercase tracking-[0.1em] text-muted">{step}</div>
          ) : null}
        </header>
        <main className="flex flex-1 flex-col gap-5">{children}</main>
      </div>
    </div>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3.5 text-[13.5px] leading-relaxed text-muted">
      <span className="mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card-2">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      </span>
      <div className="pt-1">{children}</div>
    </div>
  );
}

export function Progress({ total, done }: { total: number; done: number }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className={`h-full w-full origin-left rounded-full bg-coral transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] ${i < done ? "scale-x-100" : "scale-x-0"}`} />
        </div>
      ))}
    </div>
  );
}

export function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-2xl border border-bad/25 bg-bad/[0.04] px-4 py-3 text-sm text-bad">
      {message}
    </div>
  );
}

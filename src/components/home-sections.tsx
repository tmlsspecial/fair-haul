import Link from "next/link";
import { RULES } from "@/lib/rankings";
import { Reveal } from "./motion";
import { ArrowRightIcon, CheckIcon } from "./icons";

/**
 * "The job ad vs the settlements" — adapted from the 21st.dev Comparison Section (Hirael comparison-03, MIT).
 * Why: every driver has been burned by a job ad. Naming the exact lines recruiters use, struck through,
 * next to what FAIR HAUL measures instead, is the sharpest reason to care. The left column is labeled as
 * typical job-ad lines, not quotes from any real carrier.
 */
const AD = ["Up to $2,000 a week", "Home every weekend", "Detention paid", "Late-model equipment"];
const REPORTED = [
  ["Median weekly take-home", "after deductions, from real settlement statements"],
  ["Home time honored", "how often drivers got home when they were promised"],
  ["Detention and layovers", "whether drivers actually got paid for them"],
  ["Equipment", "how the drivers who run it rate it"],
] as const;

export function JobAdVsSettlements() {
  return (
    <section className="border-t border-line bg-card">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 py-24">
        <Reveal className="flex max-w-[720px] flex-col gap-3">
          <span className="eyebrow">Before you sign on</span>
          <h2 className="section-title">Read the job ad. Then read what drivers took home.</h2>
        </Reveal>
        <Reveal delay={0.05}>
          <div className="grid gap-px overflow-hidden rounded-[24px] border border-line bg-line md:grid-cols-2">
            <div className="flex flex-col gap-6 bg-card-2 p-7 sm:p-9">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">What a typical job ad says</div>
              <ul className="flex flex-col gap-5">
                {AD.map((t) => (
                  <li key={t} className="flex items-center gap-3.5">
                    <span aria-hidden="true" className="h-px w-4 bg-muted/50" />
                    <span className="font-display text-[26px] font-bold leading-none text-muted/70 line-through decoration-muted/40 decoration-2">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-6 bg-card p-7 sm:p-9">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-action">What drivers report on FAIR HAUL</div>
              <ul className="flex flex-col gap-4">
                {REPORTED.map(([title, sub]) => (
                  <li key={title} className="flex gap-3.5">
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-good text-white">
                      <CheckIcon size={11} />
                    </span>
                    <span className="flex flex-col">
                      <span className="font-display text-[24px] font-bold leading-tight text-brand">{title}</span>
                      <span className="text-[15px] text-muted">{sub}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
        <dl className="grid gap-6 text-[14px] text-muted sm:grid-cols-3">
          {[
            [`${RULES.minStatements} statements`, `from ${RULES.minDrivers} different drivers before a carrier is ranked`],
            ["1 vote", "per driver, however many weeks they upload"],
            ["$0", "a carrier can pay to move up"],
          ].map(([v, l]) => (
            <div key={v} className="flex flex-col gap-1 border-l-2 border-coral pl-4">
              <dt className="num text-[30px] font-bold leading-none text-brand">{v}</dt>
              <dd className="leading-snug">{l}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/**
 * "What happens to your settlement" — the trust centerpiece, on the one dark band.
 * Why: the #1 reason a driver won't upload is fear their carrier finds out. A plain three-column
 * receipt (kept / deleted / never shown) answers that with specifics instead of a privacy badge.
 */
const KEEP = ["Weekly take-home, rounded to $5", "Miles and how you're paid", "Your carrier's name and USDOT", "Your five answers about the carrier", "The name on the statement, only to match your CDL"];
const DELETE = ["The settlement file, right after it's read", "Your CDL photo, right after it's checked", "Your license number is never saved"];
const HIDDEN = ["Your name", "Your phone number", "Which statements are yours"];

function ReceiptCol({ title, items, tone }: { title: string; items: string[]; tone: "keep" | "delete" | "hidden" }) {
  const mark = tone === "keep" ? "＋" : tone === "delete" ? "×" : "—";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-dashed border-white/15 pb-3">
        <span className="font-display text-[22px] font-bold">{title}</span>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">{items.length} items</span>
      </div>
      <ul className="flex flex-col gap-3">
        {items.map((t) => (
          <li key={t} className="flex gap-3 text-[15px] leading-snug text-white/80">
            <span className={`w-4 shrink-0 text-center font-mono ${tone === "keep" ? "text-[#7ee2a1]" : tone === "delete" ? "text-coral" : "text-white/40"}`}>{mark}</span>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PrivacyReceipt() {
  return (
    <section id="privacy" className="night-light scroll-mt-20 text-white">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-12 px-6 py-24">
        <Reveal className="flex max-w-[720px] flex-col gap-3">
          <span className="eyebrow !text-coral">Your data</span>
          <h2 className="section-title !text-white">What happens to your settlement</h2>
          <p className="text-[17px] leading-relaxed text-white/65">
            Your carrier never finds out you uploaded. Here is exactly what we keep, what we throw away, and what nobody ever sees.
          </p>
        </Reveal>
        <Reveal delay={0.05}>
          <div className="grid gap-10 rounded-[24px] border border-white/10 bg-white/[0.03] p-7 sm:p-10 md:grid-cols-3">
            <ReceiptCol title="We keep" items={KEEP} tone="keep" />
            <ReceiptCol title="We delete" items={DELETE} tone="delete" />
            <ReceiptCol title="Nobody sees" items={HIDDEN} tone="hidden" />
          </div>
        </Reveal>
        <p className="text-[14px] text-white/50">
          Carriers only ever see totals and ranges from {RULES.minDrivers} or more drivers, never a single driver&apos;s numbers.{" "}
          <Link href="/privacy" className="font-semibold !text-white/80 underline decoration-white/30 underline-offset-2 hover:!text-white">
            Read the privacy policy
          </Link>
        </p>
      </div>
    </section>
  );
}

/**
 * Closing CTA with a slow orange beam tracing the card border.
 * Adapted from the 21st.dev "CTA Section" (karaui): rotating conic-gradient border, 8s linear, decorative only.
 */
export function FinalCta({ foundingLeft, signedIn }: { foundingLeft: number; signedIn: boolean }) {
  return (
    <section className="bg-page">
      <div className="mx-auto max-w-[1200px] px-6 pb-24">
        <Reveal>
          <div className="beam-card relative isolate overflow-hidden rounded-[30px] p-px">
            <div className="relative flex flex-col items-center gap-5 rounded-[29px] bg-card px-6 py-14 text-center sm:px-12 sm:py-16">
              <span className="eyebrow">{foundingLeft > 0 ? `${foundingLeft.toLocaleString()} Founding Driver spots left` : "Real pay, on the record"}</span>
              <h2 className="section-title max-w-[760px] !text-[clamp(40px,6vw,68px)]">Put real pay on the record.</h2>
              <p className="max-w-[560px] text-[17px] leading-relaxed text-muted">
                The first 1,000 verified drivers get a Founding Driver badge with their number on it. Your upload also helps get your carrier ranked.
              </p>
              <div className="mt-1 flex flex-wrap justify-center gap-3">
                <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group !px-6">
                  {signedIn ? "Upload my settlement" : "Compare my pay"}
                  <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link href="/rankings" className="btn-secondary !px-6">
                  See the rankings
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

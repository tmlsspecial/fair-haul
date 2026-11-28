import Link from "next/link";
import { RULES } from "@/lib/rankings";
import { Reveal } from "./motion";
import { ArrowRightIcon } from "./icons";
import { HighwayScroll } from "./truck";

/**
 * "Read the job ad. Then read what drivers took home."
 * Layout adapted from the 21st.dev Comparison Section (Hirael comparison-03, MIT): the old way struck through,
 * the new way stated plainly, side by side. Why: every driver has been burned by a job ad, so naming the
 * exact lines recruiters use is the fastest way to say why FAIR HAUL exists. Left column = typical ad lines,
 * not quotes from any real carrier.
 */
const AD = ["Up to $2,000 a week", "Home every weekend", "Detention paid", "Late-model equipment"];
const REPORTED = [
  ["Median weekly take-home", "after deductions, from real settlement statements"],
  ["Home time honored", "how often drivers got home when promised"],
  ["Detention and layovers", "whether drivers actually got paid for them"],
  ["Equipment", "how the drivers who run it rate it"],
] as const;

export function JobAdVsSettlements() {
  return (
    <section className="border-t border-line bg-card">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-12 px-6 py-24">
        <Reveal className="max-w-[760px]">
          <h2 className="section-title">Read the job ad. Then read what drivers took home.</h2>
        </Reveal>
        <Reveal delay={0.05}>
          <div className="grid gap-12 md:grid-cols-2 md:gap-16">
            <div className="flex flex-col gap-5">
              <div className="text-[15px] font-medium text-muted">What a typical job ad says</div>
              <ul className="flex flex-col gap-4">
                {AD.map((t) => (
                  <li key={t} className="font-display text-[clamp(26px,3vw,34px)] leading-tight text-muted/60 line-through decoration-2">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-5">
              <div className="text-[15px] font-medium text-action">What drivers report on FAIR HAUL</div>
              <ul className="flex flex-col gap-4">
                {REPORTED.map(([title, sub]) => (
                  <li key={title} className="flex flex-col">
                    <span className="font-display text-[clamp(26px,3vw,34px)] leading-tight text-fg">{title}</span>
                    <span className="text-[16px] text-muted">{sub}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** How it works: three plain steps under a truck that drives as you scroll. */
export function HowItWorks() {
  const steps = [
    ["Verify you're a driver", "A text code and a photo of your CDL. Once, about a minute."],
    ["Upload a settlement", "Snap your weekly settlement. We read the numbers, check the math and delete the file."],
    ["See where you stand", "Your take-home next to drivers who haul what you haul, and who pays the most."],
  ];
  return (
    <section id="how" className="scroll-mt-20 bg-page">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-12 px-6 py-24">
        <Reveal className="max-w-[760px]">
          <h2 className="section-title">Three steps. About two minutes, once.</h2>
        </Reveal>
        <HighwayScroll light />
        <ol className="grid gap-10 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex flex-col gap-3">
              <span className="num text-[44px] leading-none text-coral">{i + 1}</span>
              <h3 className="font-display text-[26px] leading-tight text-fg">{title}</h3>
              <p className="text-[16px] leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ol>
        <p className="text-[15px] text-muted">
          A carrier needs {RULES.minStatements} statements from {RULES.minDrivers} different drivers before it&apos;s ranked. One driver, one vote, and carriers
          can&apos;t pay to move up.
        </p>
      </div>
    </section>
  );
}

/**
 * "What happens to your settlement" — the one inverted band on the page.
 * Why: the biggest reason a driver won't upload is fear their carrier finds out. Three plain lists
 * (kept, deleted, never shown) answer that with specifics instead of a privacy badge.
 */
const KEEP = ["Weekly take-home, rounded to $5", "Miles and how you're paid", "Your carrier's name and USDOT", "Your five answers about the carrier", "The name on the statement, only to match your CDL"];
const DELETE = ["The settlement file, right after it's read", "Your CDL photo, right after it's checked", "Your license number is never saved"];
const HIDDEN = ["Your name", "Your phone number", "Which statements are yours"];

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-display text-[26px] leading-tight text-inv">{title}</h3>
      <ul className="flex flex-col gap-2.5">
        {items.map((t) => (
          <li key={t} className="text-[16px] leading-snug text-inv/70">
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PrivacyReceipt() {
  return (
    <section id="privacy" className="band scroll-mt-20">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-14 px-6 py-24">
        <Reveal className="flex max-w-[720px] flex-col gap-4">
          <h2 className="section-title !text-inv">What happens to your settlement</h2>
          <p className="text-[18px] leading-relaxed text-inv/70">Your carrier never finds out you uploaded. Here is exactly what we keep, what we throw away, and what nobody sees.</p>
        </Reveal>
        <Reveal delay={0.05}>
          <div className="grid gap-12 md:grid-cols-3">
            <List title="We keep" items={KEEP} />
            <List title="We delete" items={DELETE} />
            <List title="Nobody sees" items={HIDDEN} />
          </div>
        </Reveal>
        <p className="text-[15px] text-inv/60">
          Carriers only ever see totals and ranges from {RULES.minDrivers} or more drivers.{" "}
          <Link href="/privacy" className="font-semibold underline underline-offset-2">
            Privacy policy
          </Link>
        </p>
      </div>
    </section>
  );
}

/** Closing call to action. One headline, one button, the founding hook. Nothing else. */
export function FinalCta({ foundingLeft, signedIn }: { foundingLeft: number; signedIn: boolean }) {
  return (
    <section className="border-t border-line bg-page">
      <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-6 px-6 py-28 text-center">
        <h2 className="section-title max-w-[820px] !text-[calc(clamp(44px,6.4vw,80px)*var(--display-scale))]">Put real pay on the record.</h2>
        <p className="max-w-[560px] text-[18px] leading-relaxed text-muted">
          {foundingLeft > 0
            ? `The first 1,000 verified drivers get a numbered Founding Driver badge. ${foundingLeft.toLocaleString()} left.`
            : "Every settlement makes the rankings harder to argue with."}
        </p>
        <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group !min-h-14 !px-8 !text-[17px]">
          {signedIn ? "Upload my settlement" : "Compare my pay"}
          <ArrowRightIcon size={17} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}

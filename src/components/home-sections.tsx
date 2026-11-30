import Link from "next/link";
import { RULES } from "@/lib/rankings";
import { RUN_BY_CARRIER } from "@/lib/legal";
import { ArrowRightIcon } from "./icons";
import { ShareSite } from "./share-site";

/**
 * How it works: four green mile markers down a dashed lane line.
 * Why mile markers: drivers count their day in them, and four plain stops make two minutes feel short.
 */
const MILES = [
  ["A text code to your phone", "One account per phone number, so nobody can flood the rankings."],
  ["The front of your CDL", "We read the printed name, class, state and expiration, then delete the photo. Your license number is never saved."],
  ["One settlement statement", "Paper, PDF or a screenshot. We read the carrier, week, miles and net pay, and you tap Yes or Fix."],
  ["See where you stand", "Your take-home next to drivers on similar runs, and the carriers that pay more."],
] as const;

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20">
      <div className="mx-auto flex max-w-[1120px] flex-wrap gap-x-24 gap-y-12 px-6 py-24 md:py-28">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <h2 className="section-title">Four stops, about two minutes.</h2>
          <p className="max-w-[380px] text-[18px] leading-relaxed text-muted">You verify once. After that, every settlement you add takes about 30 seconds.</p>
          <p className="max-w-[380px] text-[15px] leading-relaxed text-muted">
            A carrier needs {RULES.minStatements} statements from {RULES.minDrivers} different drivers before it&apos;s ranked. One driver, one vote, and carriers
            can&apos;t pay to move up.
          </p>
        </div>
        <ol className="mile-line flex min-w-0 flex-[1_1_520px] flex-col gap-10">
          {MILES.map(([title, body], i) => {
            const last = i === MILES.length - 1;
            return (
              <li key={title} className="flex items-start gap-7">
                <span
                  aria-hidden="true"
                  className={`flex h-[88px] w-[58px] flex-none flex-col items-center justify-center gap-0.5 ${last ? "rounded-[8px] bg-fg text-inv" : "sign-sm"}`}
                >
                  <span className="text-[11px] font-extrabold tracking-[0.1em]">MILE</span>
                  <span className="text-[32px] font-black leading-none">{i + 1}</span>
                </span>
                <div className="flex min-w-0 flex-col gap-2 pt-2.5">
                  <h3 className="text-[23px] font-extrabold leading-tight text-fg">{title}</h3>
                  <p className="text-[17px] leading-relaxed text-muted">{body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/**
 * What happens to your settlement. The biggest reason a driver won't upload is fear their carrier finds out,
 * so three plain lists (kept, deleted, never shown) answer it with specifics instead of a privacy badge.
 */
const KEEP = ["Weekly take-home, rounded to $5", "Miles and how you're paid", "Your carrier's name and USDOT", "Your five answers about the carrier", "The name on the statement, only to match your CDL"];
const DELETE = ["The settlement file, right after it's read", "Your CDL photo, right after it's checked", "Your license number is never saved"];
const HIDDEN = ["Your name", "Your phone number", "Which statements are yours"];

export function PrivacySection() {
  const cols: [string, string[]][] = [
    ["Kept", KEEP],
    ["Deleted", DELETE],
    ["Never shown", HIDDEN],
  ];
  return (
    <section id="privacy" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-12 px-6 py-24 md:py-28">
        <div className="flex max-w-[720px] flex-col gap-4">
          <h2 className="section-title">What happens to your settlement</h2>
          <p className="text-[18px] leading-relaxed text-muted">{RUN_BY_CARRIER ? "We never tell a carrier who uploaded." : "Your carrier never finds out you uploaded."} Here is exactly what we keep, what we throw away, and what nobody sees.</p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-8 border-t border-line-2">
          {cols.map(([title, items]) => (
            <div key={title} className="flex flex-col gap-4 pt-6">
              <h3 className="eyebrow flex items-center gap-2.5 !text-fg">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[2px] bg-coral ring-1 ring-fg" />
                {title}
              </h3>
              <ul className="flex flex-col gap-2.5">
                {items.map((t) => (
                  <li key={t} className="text-[17px] leading-snug text-soft">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="text-[15px] text-muted">
          Carriers only ever see rounded figures for {RULES.minDrivers} or more drivers together, and pay ranges for {RULES.minDriversPerPayType} or more.{" "}
          <Link href="/privacy" className="tap font-semibold text-fg underline">
            Privacy policy
          </Link>
        </p>
      </div>
    </section>
  );
}

/** Closing call to action: the founding hook, one button, and a one-tap invite. */
export function FoundingSection({ foundingLeft, signedIn, starsOn = false }: { foundingLeft: number; signedIn: boolean; starsOn?: boolean }) {
  return (
    <section id="start" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-end justify-between gap-9 px-6 py-24 md:py-32">
        <div className="flex min-w-0 max-w-[700px] flex-[1_1_520px] flex-col gap-5">
          <h2 className="section-title !text-[clamp(38px,4.2vw,64px)]">{foundingLeft > 0 ? "Be one of the first 1,000." : "Put your pay on the record."}</h2>
          <p className="max-w-[600px] text-[18px] leading-relaxed text-muted">
            {foundingLeft > 0
              ? starsOn
                ? `The first 1,000 verified drivers become Founding Drivers: a numbered badge, and stars for every statement that get you free trucker gear. ${foundingLeft.toLocaleString()} spots left.`
                : `The first 1,000 verified drivers become Founding Drivers, with a numbered badge on their profile. ${foundingLeft.toLocaleString()} spots left.`
              : "Every settlement you add makes the rankings sharper for the next driver on your lane."}{" "}
            {starsOn && foundingLeft > 0 ? (
              <Link href="/stars" className="tap whitespace-nowrap">
                How stars work
              </Link>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group !min-h-[62px] !px-7 !text-[19px]">
            {signedIn ? "Upload my settlement" : "Compare my pay"}
            <ArrowRightIcon size={19} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
          <ShareSite />
        </div>
      </div>
    </section>
  );
}

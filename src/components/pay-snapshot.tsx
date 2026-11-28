import Link from "next/link";
import type { PaySnapshot } from "@/lib/rankings";
import { RULES } from "@/lib/rankings";
import { INDUSTRY_PAY } from "@/lib/industry";
import { Reveal } from "./motion";
import { ArrowRightIcon } from "./icons";
import { CountUp } from "./gsap";

const TYPE_LABEL: Record<string, string> = { cpm: "Paid by the mile", percent: "Paid a percentage", owner_op: "Owner-operators" };
const usd = (cents: number) => "$" + (Math.round(cents / 100 / 5) * 5).toLocaleString("en-US");

/** Decorative rising line for the hero stat card. */
function Spark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-70">
      <defs>
        <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#F27C73" stopOpacity="0.35" />
          <stop offset="1" stopColor="#F27C73" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 64 C40 60 60 52 90 54 S150 40 180 36 240 30 300 12 L300 80 L0 80Z" fill="url(#spark-fill)" />
      <path d="M0 64 C40 60 60 52 90 54 S150 40 180 36 240 30 300 12" fill="none" stroke="#F27C73" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function DarkStat({ label, value, unit, foot, children }: { label: string; value: string; unit?: string; foot: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="grain relative isolate flex min-h-[200px] flex-col gap-1.5 overflow-hidden rounded-[22px] bg-night p-7 text-white shadow-[0_30px_60px_-30px_rgb(14_16_20/0.7)]">
      <div aria-hidden="true" className="absolute -right-16 -top-20 -z-10 h-56 w-56 rounded-full bg-coral/25 blur-3xl" />
      <Spark />
      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/55">{label}</div>
      <div className="num text-[56px] font-bold leading-none">
        <CountUp value={value} />
        {unit ? <span className="ml-1 text-xl font-medium text-white/60">{unit}</span> : null}
      </div>
      <div className="relative text-[13px] text-white/70">{foot}</div>
      {children}
    </div>
  );
}

/** Public, anonymous pay numbers from every verified statement. Shown to everyone. */
export function PaySnapshotSection({ s, signedIn, equipmentLabel = "DRY VAN" }: { s: PaySnapshot; signedIn: boolean; equipmentLabel?: string }) {
  return (
    <section id="pay" className="relative scroll-mt-20 bg-page">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-9 px-6 py-24">
        <Reveal className="flex flex-col gap-3">
          <span className="eyebrow">{s.shown ? "From real settlements" : "Driver pay today"}</span>
          <h2 className="section-title max-w-[760px]">
            {s.shown ? `What ${equipmentLabel === "OTHER" ? "" : equipmentLabel.toLowerCase() + " "}drivers are really taking home` : "What the industry says drivers make"}
          </h2>
        </Reveal>

        {s.shown ? (
          <>
            <Reveal delay={0.05} className="grid gap-4 md:grid-cols-[1.3fr_1fr_1fr]">
              <DarkStat label="Typical weekly take-home" value={usd(s.medianCents!)} foot="after every deduction" />
              <div className="card card-hover flex flex-col justify-between gap-4 p-7">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Middle half of drivers</div>
                <div className="num text-[34px] font-bold leading-tight text-brand">
                  {usd(s.p25Cents!)}
                  <span className="text-line-2"> – </span>
                  {usd(s.p75Cents!)}
                </div>
                <div className="relative h-2 rounded-full bg-line">
                  <div className="absolute inset-y-0 left-[25%] right-[25%] rounded-full bg-gradient-to-r from-mist to-mist-deep" />
                </div>
                <div className="text-[13px] text-muted">per week</div>
              </div>
              {s.centsPerMile != null ? (
                <div className="card card-hover flex flex-col justify-between gap-4 p-7">
                  <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Take-home per mile</div>
                  <div className="num text-[56px] font-bold leading-none text-brand">
                    <CountUp value={s.centsPerMile.toFixed(0)} />
                    <span className="text-3xl text-coral">¢</span>
                  </div>
                  <div className="text-[13px] text-muted">what lands in the driver&apos;s pocket</div>
                </div>
              ) : null}
            </Reveal>

            <Reveal delay={0.1} className="flex flex-wrap gap-3">
              {s.byPayType.map((t) => (
                <div key={t.payType} className="flex items-center gap-3 rounded-full border border-line bg-card py-2 pl-4 pr-2 shadow-[0_1px_2px_rgb(14_16_20/0.04)]">
                  <span className="text-[14px] font-medium text-soft">{TYPE_LABEL[t.payType]}</span>
                  <span className={`num rounded-full px-3 py-1 text-[15px] font-bold ${t.medianCents != null ? "bg-card-2 text-brand" : "bg-card-2 text-muted"}`}>
                    {t.medianCents != null ? `${usd(t.medianCents)}/wk` : "Not enough data yet"}
                  </span>
                </div>
              ))}
            </Reveal>

            <p className="font-mono text-[12px] leading-relaxed text-muted">
              Median of each driver&apos;s own typical week · {s.statements.toLocaleString()} verified statements from {s.drivers.toLocaleString()} drivers at{" "}
              {s.carriers.toLocaleString()} carriers · last {RULES.windowWeeks} weeks
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-muted">
              <span className="rounded-full border border-line bg-card px-3 py-1 font-semibold text-soft">Industry figures</span>
              Published studies, before taxes and deductions. Not FAIR HAUL data yet.
            </div>
            <Reveal delay={0.05} className="grid gap-4 md:grid-cols-3">
              {INDUSTRY_PAY.map((f, i) =>
                i === 0 ? (
                  <DarkStat key={f.source} label={f.label} value={f.value} unit={f.unit} foot={<span className="font-semibold text-white/85">{f.weekly}</span>}>
                    <div className="relative text-[13px] leading-normal text-white/65">{f.detail}</div>
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="relative mt-auto pt-2 text-[13px] font-semibold !text-coral">
                      Source: {f.source}
                    </a>
                  </DarkStat>
                ) : (
                  <div key={f.source} className="card card-hover flex flex-col gap-1.5 p-7">
                    <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{f.label}</div>
                    <div className="num text-[44px] font-bold leading-none text-brand">
                      {f.value}
                      <span className="ml-1 text-lg font-medium text-muted">{f.unit}</span>
                    </div>
                    <div className="text-[13px] font-semibold text-soft">{f.weekly}</div>
                    <div className="text-[13px] leading-normal text-muted">{f.detail}</div>
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="mt-auto pt-2 text-[13px] font-semibold">
                      Source: {f.source}
                    </a>
                  </div>
                ),
              )}
            </Reveal>
            <div className="flex flex-wrap items-center justify-between gap-5 rounded-[22px] border border-line bg-gradient-to-r from-card via-card to-action-soft p-7">
              <p className="max-w-[680px] text-[15px] leading-relaxed text-soft">
                <strong className="text-brand">Those are gross numbers reported by employers.</strong> FAIR HAUL will show what actually lands in your
                pocket, from drivers&apos; own settlements, as soon as {RULES.minDriversPublic} verified drivers have uploaded
                {s.drivers ? ` (${s.drivers} so far)` : ""}.
              </p>
              <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary group">
                {signedIn ? "Upload my settlement" : "Be one of the first"}
                <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

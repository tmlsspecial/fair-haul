import Link from "next/link";
import type { PaySnapshot } from "@/lib/rankings";
import { RULES } from "@/lib/rankings";
import { INDUSTRY_PAY } from "@/lib/industry";
import { Reveal } from "./motion";
import { CountUp } from "./gsap";

const usd = (cents: number) => "$" + (Math.round(cents / 100 / 5) * 5).toLocaleString("en-US");

/** One number with its label. Three of these in a row, divided by hairlines. */
function Stat({ label, value, unit, foot, children, compact = false }: { label: string; value: string; unit?: string; foot?: React.ReactNode; children?: React.ReactNode; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-2 border-line py-6 sm:py-2 sm:pl-8 sm:first:pl-0 [&:not(:first-child)]:border-t sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:border-t-0">
      <div className="text-[15px] font-medium text-muted">{label}</div>
      <div className={`num whitespace-nowrap leading-none text-fg ${compact ? "text-[clamp(32px,3.4vw,44px)]" : "text-[clamp(44px,5vw,60px)]"}`}>
        <CountUp value={value} />
        {unit ? <span className="ml-1 text-[0.45em] text-muted">{unit}</span> : null}
      </div>
      {foot ? <div className="text-[14px] text-muted">{foot}</div> : null}
      {children}
    </div>
  );
}

/** Public pay numbers. Real data once enough drivers report; sourced industry figures until then. */
export function PaySnapshotSection({ s, signedIn, equipmentLabel = "DRY VAN" }: { s: PaySnapshot; signedIn: boolean; equipmentLabel?: string }) {
  const eq = equipmentLabel === "OTHER" ? "" : equipmentLabel.toLowerCase() + " ";
  return (
    <section id="pay" className="scroll-mt-20 bg-page">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-10 px-6 py-24">
        <Reveal className="flex max-w-[700px] flex-col gap-3">
          <h2 className="section-title">{s.shown ? `What ${eq}drivers are taking home` : "What the industry says you make"}</h2>
          <p className="text-[17px] leading-relaxed text-muted">
            {s.shown
              ? `From ${s.statements.toLocaleString()} verified statements by ${s.drivers.toLocaleString()} drivers over the last ${RULES.windowWeeks} weeks, after every deduction.`
              : "Averages carriers report, before taxes and deductions. Real take-home from drivers' own settlements replaces these once enough drivers upload."}
          </p>
        </Reveal>

        <Reveal delay={0.05}>
          {s.shown ? (
            <div className="grid sm:grid-cols-3">
              <Stat label="Typical weekly take-home" value={usd(s.medianCents!)} foot="after every deduction" />
              <Stat compact label="Middle half of drivers" value={`${usd(s.p25Cents!)} – ${usd(s.p75Cents!)}`} foot="per week" />
              {s.centsPerMile != null ? <Stat label="Take-home per mile" value={s.centsPerMile.toFixed(0)} unit="¢" foot="what lands in the driver's pocket" /> : null}
            </div>
          ) : (
            <div className="grid sm:grid-cols-3">
              {INDUSTRY_PAY.map((f) => (
                <Stat key={f.source} label={f.label} value={f.value} unit={f.unit} foot={f.weekly}>
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-[14px] font-semibold">
                    Source: {f.source}
                  </a>
                </Stat>
              ))}
            </div>
          )}
        </Reveal>

        {!s.shown ? (
          <p className="text-[16px] text-muted">
            Real numbers go live here once {RULES.minDriversPublic} verified drivers upload{s.drivers ? ` (${s.drivers} so far)` : ""}.{" "}
            <Link href={signedIn ? "/upload" : "/signup"} className="font-semibold">
              Be one of them
            </Link>
          </p>
        ) : null}
      </div>
    </section>
  );
}

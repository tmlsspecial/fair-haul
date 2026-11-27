import Link from "next/link";
import type { PaySnapshot } from "@/lib/rankings";
import { RULES } from "@/lib/rankings";
import { INDUSTRY_PAY } from "@/lib/industry";

const TYPE_LABEL: Record<string, string> = { cpm: "Paid by the mile", percent: "Paid a percentage", owner_op: "Owner-operators" };
const usd = (cents: number) => "$" + (Math.round(cents / 100 / 5) * 5).toLocaleString("en-US");

/** Public, anonymous pay numbers from every verified statement. Shown to everyone. */
export function PaySnapshotSection({ s, signedIn, equipmentLabel = "DRY VAN" }: { s: PaySnapshot; signedIn: boolean; equipmentLabel?: string }) {
  return (
    <section id="pay" className="scroll-mt-20 border-b border-line bg-card">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-6 py-16">
        <div className="flex flex-col gap-2">
          <div className="text-[13px] font-bold tracking-[0.12em] text-action">{s.shown ? "FROM REAL SETTLEMENTS" : "DRIVER PAY TODAY"}</div>
          <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold leading-tight text-brand">
            {s.shown ? `What ${equipmentLabel === "OTHER" ? "" : equipmentLabel.toLowerCase() + " "}drivers are really taking home` : "What the industry says drivers make"}
          </h2>
        </div>

        {s.shown ? (
          <>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">
              <div className="flex flex-col gap-1 rounded-2xl bg-brand p-6 text-white">
                <div className="text-sm text-white/75">Typical weekly take-home</div>
                <div className="font-display text-5xl font-bold">{usd(s.medianCents!)}</div>
                <div className="text-[13px] text-white/75">after every deduction</div>
              </div>
              <div className="card flex flex-col gap-1 p-6">
                <div className="text-sm text-muted">Middle half of drivers</div>
                <div className="font-display text-3xl font-bold text-brand">
                  {usd(s.p25Cents!)} – {usd(s.p75Cents!)}
                </div>
                <div className="text-[13px] text-muted">per week</div>
              </div>
              {s.centsPerMile != null ? (
                <div className="card flex flex-col gap-1 p-6">
                  <div className="text-sm text-muted">Take-home per mile</div>
                  <div className="font-display text-3xl font-bold text-brand">{s.centsPerMile.toFixed(0)}¢</div>
                  <div className="text-[13px] text-muted">what lands in the driver&apos;s pocket</div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              {s.byPayType.map((t) => (
                <div key={t.payType} className="flex items-center gap-3 rounded-xl border border-line bg-card-2 px-4 py-3">
                  <span className="text-sm font-semibold text-soft">{TYPE_LABEL[t.payType]}</span>
                  <span className="font-display text-lg font-bold text-brand">{t.medianCents != null ? `${usd(t.medianCents)}/wk` : "Not enough data yet"}</span>
                </div>
              ))}
            </div>

            <p className="text-[13px] text-muted">
              Median of each driver&apos;s own typical week · {s.statements.toLocaleString()} verified statements from {s.drivers.toLocaleString()} drivers at{" "}
              {s.carriers.toLocaleString()} carriers · last {RULES.windowWeeks} weeks
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <span className="rounded-full bg-card-2 px-3 py-1 font-semibold text-soft">Industry figures</span>
              Published studies, before taxes and deductions. Not FAIR HAUL data yet.
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-4">
              {INDUSTRY_PAY.map((f, i) => (
                <div key={f.source} className={`flex flex-col gap-1.5 rounded-2xl p-6 ${i === 0 ? "bg-brand text-white" : "card"}`}>
                  <div className={`text-sm ${i === 0 ? "text-white/75" : "text-muted"}`}>{f.label}</div>
                  <div className={`font-display text-4xl font-bold ${i === 0 ? "" : "text-brand"}`}>
                    {f.value}
                    <span className={`text-lg font-medium ${i === 0 ? "text-white/75" : "text-muted"}`}>{f.unit}</span>
                  </div>
                  <div className={`text-[13px] font-semibold ${i === 0 ? "text-white/85" : "text-soft"}`}>{f.weekly}</div>
                  <div className={`text-[13px] leading-normal ${i === 0 ? "text-white/70" : "text-muted"}`}>{f.detail}</div>
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className={`mt-auto pt-2 text-[13px] font-semibold ${i === 0 ? "!text-coral" : ""}`}>
                    Source: {f.source}
                  </a>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-card-2 p-6">
              <p className="max-w-[680px] text-[15px] leading-normal text-soft">
                <strong className="text-brand">Those are gross numbers reported by employers.</strong> FAIR HAUL will show what actually lands in your
                pocket, from drivers&apos; own settlements, as soon as {RULES.minDriversPublic} verified drivers have uploaded
                {s.drivers ? ` (${s.drivers} so far)` : ""}.
              </p>
              <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary">
                {signedIn ? "Upload my settlement" : "Be one of the first"}
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

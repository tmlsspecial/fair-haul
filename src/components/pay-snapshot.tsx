import Link from "next/link";
import type { PaySnapshot } from "@/lib/rankings";
import { RULES } from "@/lib/rankings";

const TYPE_LABEL: Record<string, string> = { cpm: "Paid by the mile", percent: "Paid a percentage", owner_op: "Owner-operators" };
const usd = (cents: number) => "$" + (Math.round(cents / 100 / 5) * 5).toLocaleString("en-US");

/** Public, anonymous pay numbers from every verified statement. Shown to everyone. */
export function PaySnapshotSection({ s, signedIn }: { s: PaySnapshot; signedIn: boolean }) {
  return (
    <section id="pay" className="scroll-mt-20 border-b border-line bg-card">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-6 py-16">
        <div className="flex flex-col gap-2">
          <div className="text-[13px] font-bold tracking-[0.12em] text-action">FROM REAL SETTLEMENTS</div>
          <h2 className="font-display text-[clamp(28px,4vw,40px)] font-bold leading-tight text-brand">What dry van drivers are really taking home</h2>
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
          <div className="card flex flex-col items-start gap-3 p-7">
            <p className="max-w-[640px] text-[16px] leading-normal text-soft">
              We&apos;re collecting the first statements now. Pay numbers appear here as soon as {RULES.minDriversPublic} verified drivers have
              uploaded{s.drivers ? `, and ${s.drivers} already have` : ""}. Be one of the first.
            </p>
            <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary">
              {signedIn ? "Upload my settlement" : "Sign up free"}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

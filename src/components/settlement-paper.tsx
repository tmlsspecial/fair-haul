/**
 * The example settlement in the hero: a sheet of paper on the asphalt.
 * The driver's name is blacked out, and net pay (what carriers get ranked on) sits on a green
 * highway-sign plate. Example numbers only, and the caption says so.
 */
const EARNINGS: [string, string][] = [
  ["Line haul 2,600 mi × $0.62", "$1,612.00"],
  ["Detention", "$75.00"],
  ["Stop pay", "$40.00"],
];
const DEDUCTIONS: [string, string][] = [
  ["Federal tax & FICA", "−$277.00"],
  ["Health insurance", "−$62.00"],
];

function Line({ label, amount, className = "" }: { label: string; amount: string; className?: string }) {
  return (
    <div className={`flex justify-between gap-3 py-[7px] ${className}`}>
      <span>{label}</span>
      <span className="whitespace-nowrap">{amount}</span>
    </div>
  );
}

export function SettlementPaper() {
  return (
    <figure className="m-0 mx-auto w-full min-w-0 max-w-[500px] flex-[1_1_420px]">
      <div className="paper paper-in rotate-[-1.2deg] rounded-[4px] p-5 font-mono text-[13px] shadow-[0_44px_80px_-36px_rgb(0_0_0/0.9)] sm:p-7 sm:text-[14px]">
        <div className="flex items-start justify-between gap-4 border-b-2 border-inv pb-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-sans text-[15px] font-extrabold tracking-[0.05em] sm:text-[17px]">SETTLEMENT STATEMENT</span>
            <span className="text-[12.5px] text-inv/70">Pay period Nov 16 – Nov 22, 2026</span>
          </div>
          <span className="whitespace-nowrap text-[12.5px] text-inv/70">No. 004817</span>
        </div>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-[18px] gap-y-[9px] border-b border-inv/15 py-3.5 text-[13px]">
          <span className="text-inv/70">Driver</span>
          <span role="img" aria-label="Driver name hidden" className="block h-[13px] w-[136px] max-w-full rounded-[2px] bg-inv" />
          <span className="text-inv/70">Carrier</span>
          <span>Example Freight Inc.</span>
          <span className="text-inv/70">Run</span>
          <span>Dry van · OTR</span>
        </div>
        <div className="flex flex-col pb-1 pt-2.5">
          {EARNINGS.map(([l, a]) => (
            <Line key={l} label={l} amount={a} />
          ))}
          <Line label="Gross pay" amount="$1,727.00" className="mt-1 border-t border-dashed border-inv/30 !pt-2.5 font-medium" />
          {DEDUCTIONS.map(([l, a]) => (
            <Line key={l} label={l} amount={a} />
          ))}
        </div>
        <div className="sign-sm plate-in mt-3 flex items-center justify-between gap-3 px-[18px] pb-3 pt-3.5">
          <span className="font-sans text-[15px] font-extrabold tracking-[0.06em]">NET PAY</span>
          <span className="font-sans text-[24px] font-extrabold sm:text-[26px]">$1,388.00</span>
        </div>
      </div>
      <figcaption className="mt-6 font-mono text-[13px] leading-relaxed text-muted">
        Example settlement. We rank carriers on net pay, and the driver&apos;s name is blacked out before anyone sees it.
      </figcaption>
    </figure>
  );
}

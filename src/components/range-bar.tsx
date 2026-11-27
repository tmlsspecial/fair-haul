import { formatUsd } from "@/lib/stats";

/** Where the driver lands against the middle 80% of drivers like them. Values in dollars. */
export function RangeBar({ low, high, median, you }: { low: number; high: number; median: number; you: number }) {
  const min = Math.min(low, you) - 50;
  const max = Math.max(high, you) + 50;
  const pos = (v: number) => `${(((v - min) / (max - min)) * 100).toFixed(1)}%`;

  return (
    <div>
      <div
        className="relative h-14"
        role="img"
        aria-label={`You took home ${formatUsd(you)}. Most drivers like you took home between ${formatUsd(low)} and ${formatUsd(high)}, with a median of ${formatUsd(median)}.`}
      >
        <div className="absolute left-0 right-0 top-6 h-2.5 rounded-full bg-[#2C3039]" />
        <div className="absolute top-6 h-2.5 rounded-full bg-[#3B4252]" style={{ left: pos(low), width: `calc(${pos(high)} - ${pos(low)})` }} />
        <div className="absolute top-[18px] h-[22px] w-0.5 bg-muted" style={{ left: pos(median) }} />
        <div className="absolute top-[42px] -translate-x-1/2 whitespace-nowrap text-[11px] text-muted" style={{ left: pos(median) }}>
          Median {formatUsd(median)}
        </div>
        <div className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-xs font-bold text-amber" style={{ left: pos(you) }}>
          You
        </div>
        <div className="absolute top-[21px] h-4 w-4 -translate-x-1/2 rounded-full border-[3px] border-ink bg-amber" style={{ left: pos(you) }} />
      </div>
      <div className="text-xs text-muted">
        Middle 80% of drivers: {formatUsd(low)} – {formatUsd(high)}
      </div>
    </div>
  );
}

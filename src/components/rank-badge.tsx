/**
 * Rank badge. The top three step down in weight so the order reads at a glance:
 * 1 is a green sign, 2 is solid off-white, 3 is an off-white outline. Everything after is quiet.
 * (Before, 3 was solid white and 2 was dark grey, so third place looked ahead of second.)
 */
const MEDAL: Record<number, string> = {
  1: "bg-coral text-on-accent ring-on-accent/70",
  2: "bg-fg text-inv ring-fg",
  3: "bg-transparent text-fg ring-fg/80",
};

export function RankBadge({ rank, size = "md" }: { rank: number; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-7 min-w-7 text-[12.5px]" : "h-9 min-w-9 text-[14px]";
  if (rank <= 3) {
    return (
      <span className={`num inline-flex flex-none items-center justify-center rounded-full px-1.5 font-bold ring-[1.5px] ring-inset ${dim} ${MEDAL[rank]}`}>
        <span className="sr-only">Rank </span>
        {rank}
      </span>
    );
  }
  return (
    <span className={`num inline-flex flex-none items-center justify-center rounded-full bg-card-2 px-1.5 font-semibold text-muted ${dim}`}>
      <span className="sr-only">Rank </span>
      {rank}
    </span>
  );
}

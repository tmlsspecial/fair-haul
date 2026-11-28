/** Medal styling for the top three, adapted from the 21st.dev leaderboard table. */
const MEDAL: Record<number, string> = {
  1: "bg-coral text-on-accent ring-coral",
  2: "bg-mist-2 text-fg ring-line-2",
  3: "bg-fg text-inv ring-fg",
};

export function RankBadge({ rank, size = "md" }: { rank: number; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-7 min-w-7 text-[12px]" : "h-9 min-w-9 text-[14px]";
  if (rank <= 3) {
    return <span className={`num inline-flex items-center justify-center rounded-full px-1.5 font-bold ring-1 ring-inset ${dim} ${MEDAL[rank]}`}>{rank}</span>;
  }
  return <span className={`num inline-flex items-center justify-center rounded-full bg-card-2 px-1.5 font-semibold text-muted ${dim}`}>{rank}</span>;
}


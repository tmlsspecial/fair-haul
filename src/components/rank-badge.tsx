/** Medal styling for the top three, adapted from the 21st.dev leaderboard table. */
const MEDAL: Record<number, string> = {
  1: "bg-gradient-to-b from-[#FFAE70] to-coral text-ink ring-coral/40 shadow-[0_6px_16px_-6px_rgb(242_124_115/0.8)]",
  2: "bg-gradient-to-b from-[#DCE6F1] to-mist text-brand ring-mist-deep/30",
  3: "bg-gradient-to-b from-[#2C4468] to-brand text-white ring-brand/30",
};

export function RankBadge({ rank, size = "md" }: { rank: number; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-7 min-w-7 text-[12px]" : "h-9 min-w-9 text-[14px]";
  if (rank <= 3) {
    return <span className={`num inline-flex items-center justify-center rounded-full px-1.5 font-bold ring-1 ring-inset ${dim} ${MEDAL[rank]}`}>{rank}</span>;
  }
  return <span className={`num inline-flex items-center justify-center rounded-full bg-card-2 px-1.5 font-semibold text-muted ${dim}`}>{rank}</span>;
}


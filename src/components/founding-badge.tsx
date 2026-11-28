/** "Founding Driver #37" badge for the first 1,000 verified drivers. */
export function FoundingBadge({ n, size = "md" }: { n: number; size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-coral/40 bg-gradient-to-b from-[#1D3050] to-night font-semibold text-white shadow-[0_8px_20px_-10px_rgb(255_122_26/0.8)] ${
        size === "sm" ? "px-3 py-1 text-[12px]" : "px-4 py-1.5 text-[14px]"
      }`}
    >
      <svg width={size === "sm" ? 13 : 15} height={size === "sm" ? 13 : 15} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 16.9 6.1 20.1l1.3-6.6L2.5 8.9l6.6-.8z" fill="#FF7A1A" />
      </svg>
      Founding Driver <span className="font-display text-[1.15em] font-extrabold tracking-wide text-coral">#{n}</span>
    </span>
  );
}

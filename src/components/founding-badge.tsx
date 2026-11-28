/** "Founding Driver #37" badge for the first 1,000 verified drivers. */
export function FoundingBadge({ n, size = "md" }: { n: number; size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-coral/40 bg-fg font-semibold text-inv  ${
        size === "sm" ? "px-3 py-1 text-[12px]" : "px-4 py-1.5 text-[14px]"
      }`}
    >
      <svg width={size === "sm" ? 13 : 15} height={size === "sm" ? 13 : 15} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 16.9 6.1 20.1l1.3-6.6L2.5 8.9l6.6-.8z" style={{ fill: "var(--accent)" }} />
      </svg>
      Founding Driver <span className="font-display text-[1.15em] font-extrabold tracking-wide text-coral">#{n}</span>
    </span>
  );
}

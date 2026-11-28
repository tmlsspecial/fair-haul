/**
 * FAIR HAUL logo — FH monogram: the F and the H share one stem, and the crossbar is where they meet.
 * Drawn in the current look's three colors: ink tile, background-colored letters, accent crossbar.
 * onDark flips it for use on an ink-colored band (tile becomes the background color).
 */
export function LogoMark({ size = 32, onDark = false }: { size?: number; onDark?: boolean }) {
  const tile = onDark ? "var(--bg)" : "var(--ink)";
  const letters = onDark ? "var(--ink)" : "var(--bg)";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="8" style={{ fill: tile }} />
      <path d="M8 8h4.2v16H8z M8 8h9.5v3.6H8z M19.8 8H24v16h-4.2z" style={{ fill: letters }} />
      <path d="M12.2 14.4h7.6v3.6h-7.6z" style={{ fill: "var(--accent)" }} />
    </svg>
  );
}

export function Logo({ size = "md", onDark = false }: { size?: "sm" | "md"; onDark?: boolean }) {
  const mark = size === "sm" ? 28 : 34;
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={mark} onDark={onDark} />
      <span
        className={`font-display leading-none tracking-[0.03em] ${size === "sm" ? "text-[20px]" : "text-[24px]"}`}
        style={{ color: onDark ? "var(--bg)" : "var(--ink)" }}
      >
        FAIR HAUL
      </span>
    </span>
  );
}

/**
 * FAIR HAUL logo — FH monogram: the F and the H share one stem, and the coral
 * crossbar is where they meet. White letters on a graphite tile. Works down to a 16px favicon.
 */
export function LogoMark({ size = 32, onDark = false }: { size?: number; onDark?: boolean }) {
  const id = `fh-tile-${size}-${onDark ? "d" : "l"}`;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={onDark ? "#2A4066" : "#24385A"} />
          <stop offset="1" stopColor={onDark ? "#14233A" : "#0F1B2D"} />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      {onDark ? <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.14" /> : null}
      <path d="M8 8h4.2v16H8z" fill="#FFFFFF" />
      <path d="M8 8h9.5v3.6H8z" fill="#FFFFFF" />
      <path d="M19.8 8H24v16h-4.2z" fill="#FFFFFF" />
      <path d="M12.2 14.4h7.6v3.6h-7.6z" fill="#FF7A1A" />
    </svg>
  );
}

export function Logo({ size = "md", onDark = false }: { size?: "sm" | "md"; onDark?: boolean }) {
  const mark = size === "sm" ? 28 : 34;
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={mark} onDark={onDark} />
      <span
        className={`font-display font-extrabold leading-none tracking-[0.045em] ${size === "sm" ? "text-[21px]" : "text-[25px]"} ${
          onDark ? "text-white" : "text-brand"
        }`}
      >
        FAIR HAUL
      </span>
    </span>
  );
}

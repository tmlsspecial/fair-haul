/**
 * FAIR HAUL logo — "the fair sign": an equals sign (equal, fair pay) whose two bars
 * lean forward like lane stripes on a highway (the haul). White bar over coral bar
 * on a graphite tile. Works down to a 16px favicon.
 */
export function LogoMark({ size = 32, onDark = false }: { size?: number; onDark?: boolean }) {
  const id = `fh-tile-${size}-${onDark ? "d" : "l"}`;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={onDark ? "#3F4550" : "#3A3F48"} />
          <stop offset="1" stopColor={onDark ? "#23272E" : "#1B1F25"} />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      {onDark ? <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.14" /> : null}
      <path d="M10.6 9h15.2l-2.3 5H8.3z" fill="#FFFFFF" />
      <path d="M8.2 17.5h15.2l-2.3 5H5.9z" fill="#F27C73" />
    </svg>
  );
}

export function Logo({ size = "md", onDark = false }: { size?: "sm" | "md"; onDark?: boolean }) {
  const mark = size === "sm" ? 26 : 30;
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={mark} onDark={onDark} />
      <span
        className={`font-display font-extrabold leading-none tracking-[0.03em] ${size === "sm" ? "text-[17px]" : "text-[20px]"} ${
          onDark ? "text-white" : "text-brand"
        }`}
      >
        FAIR HAUL
      </span>
    </span>
  );
}

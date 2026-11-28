/**
 * FAIR HAUL logo: a shield (protection, verification) with a coral check (approved),
 * next to an all-caps wordmark.
 */
export function LogoMark({ size = 32, onDark = false }: { size?: number; onDark?: boolean }) {
  const id = onDark ? "fh-shield-d" : "fh-shield-l";
  return (
    <svg width={size * 0.875} height={size} viewBox="0 0 28 32" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={onDark ? "#3A404B" : "#3A3F48"} />
          <stop offset="1" stopColor={onDark ? "#1B1E24" : "#1B1F25"} />
        </linearGradient>
      </defs>
      <path
        d="M14 1.5 25.5 5.6v8.9c0 7.6-4.9 13.3-11.5 16.1C7.4 27.8 2.5 22.1 2.5 14.5V5.6z"
        fill={onDark ? "#FFFFFF" : "#23272E"}
        opacity={onDark ? 0.14 : 1}
      />
      <path d="M14 4.4 22.8 7.6v6.9c0 6-3.7 10.5-8.8 12.9-5.1-2.4-8.8-6.9-8.8-12.9V7.6z" fill={`url(#${id})`} />
      <path d="M8.6 15.6l3.7 3.7 7.3-7.8" fill="none" stroke="#F27C73" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = "md", onDark = false }: { size?: "sm" | "md"; onDark?: boolean }) {
  const mark = size === "sm" ? 26 : 30;
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={mark} onDark={onDark} />
      <span
        className={`font-display font-extrabold leading-none tracking-[0.06em] ${size === "sm" ? "text-[16px]" : "text-[19px]"} ${
          onDark ? "text-white" : "text-brand"
        }`}
      >
        FAIR HAUL
      </span>
    </span>
  );
}

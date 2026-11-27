/**
 * FAIR HAUL logo: a shield (protection, verification) with a gold check (approved),
 * next to an all-caps wordmark.
 */
export function LogoMark({ size = 32, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <svg width={size * 0.875} height={size} viewBox="0 0 28 32" aria-hidden="true" className="shrink-0">
      <path
        d="M14 1.5 25.5 5.6v8.9c0 7.6-4.9 13.3-11.5 16.1C7.4 27.8 2.5 22.1 2.5 14.5V5.6z"
        fill={onDark ? "#FFFFFF" : "#2B2F36"}
      />
      <path
        d="M14 4.6 22.6 7.7v6.8c0 5.9-3.6 10.3-8.6 12.7-5-2.4-8.6-6.8-8.6-12.7V7.7z"
        fill={onDark ? "#2B2F36" : "#3A3F48"}
      />
      <path d="M8.6 15.6l3.7 3.7 7.3-7.8" fill="none" stroke="#F27C73" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = "md", onDark = false }: { size?: "sm" | "md"; onDark?: boolean }) {
  const mark = size === "sm" ? 26 : 32;
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={mark} onDark={onDark} />
      <span
        className={`font-display font-bold leading-none tracking-[0.08em] ${size === "sm" ? "text-[17px]" : "text-[21px]"} ${
          onDark ? "text-white" : "text-brand"
        }`}
      >
        FAIR HAUL
      </span>
    </span>
  );
}

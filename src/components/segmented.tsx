"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

/**
 * Pill toggle group with a sliding selection indicator.
 * Indicator pattern adapted from the 21st.dev "Animated Tabs" component (educalvolpz).
 * Purpose: state indication. Spring is short and nearly bounce-free so it stays out of the way.
 */
export function Segmented({
  options,
  value,
  onChange,
  label,
  dark = false,
  size = "md",
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  dark?: boolean;
  size?: "sm" | "md";
}) {
  const reduce = useReducedMotion();
  const id = useId();
  return (
    <div role="group" aria-label={label} className="inline-flex gap-1 rounded-full border border-line bg-card-2/70 p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-current={on}
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`relative min-h-11 whitespace-nowrap rounded-full px-4 font-semibold transition-colors duration-150 md:min-h-9 ${
              size === "sm" ? "text-[13px] tracking-[0.04em] md:text-[12px]" : "text-[13px]"
            } ${on ? (dark ? "text-inv" : "text-fg") : "text-muted hover:text-fg"}`}
          >
            {on ? (
              <motion.span
                layoutId={`seg-${id}`}
                aria-hidden="true"
                className={`absolute inset-0 rounded-full ${
                  dark ? "bg-brand shadow-[0_6px_14px_-6px_var(--shadow)]" : "bg-card shadow-[0_1px_3px_var(--shadow)]"
                }`}
                transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0.05 }}
              />
            ) : null}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

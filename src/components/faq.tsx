"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";

/**
 * FAQ accordion. Pattern adapted from the 21st.dev "Proximity Accordion" (spring height, rotating chevron),
 * rebuilt on plain buttons so it needs no extra UI libraries. Why it's here: these are the exact
 * objections a driver has before uploading a pay document, answered before they have to ask.
 */
export function Faq({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const reduce = useReducedMotion();
  const id = useId();
  return (
    <div className="divide-y divide-line overflow-hidden rounded-[24px] border border-line bg-card">
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div key={it.q}>
            <h3>
              <button
                type="button"
                id={`${id}-q${i}`}
                aria-expanded={on}
                aria-controls={`${id}-a${i}`}
                onClick={() => setOpen(on ? null : i)}
                className="flex w-full items-center justify-between gap-6 px-6 py-5 text-left transition-colors duration-150 hover:bg-card-2/60 sm:px-8"
              >
                <span className={`font-display text-[18px] font-bold leading-snug transition-colors sm:text-[21px] sm:leading-tight ${on ? "text-fg" : "text-soft"}`}>{it.q}</span>
                <motion.span
                  aria-hidden="true"
                  animate={{ rotate: on ? 45 : 0 }}
                  transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0 }}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${on ? "border-coral bg-coral text-on-accent" : "border-line-2 text-muted"}`}
                >
                  {/* A drawn plus (it turns 45° into a close mark), not a typed "+" that sits off-center. */}
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M7 1.5v11M1.5 7h11" />
                  </svg>
                </motion.span>
              </button>
            </h3>
            <motion.div
              id={`${id}-a${i}`}
              role="region"
              aria-labelledby={`${id}-q${i}`}
              initial={false}
              animate={{ height: on ? "auto" : 0, opacity: on ? 1 : 0 }}
              transition={reduce ? { duration: 0 } : { height: { type: "spring", duration: 0.35, bounce: 0 }, opacity: { duration: 0.2 } }}
              className="overflow-hidden"
            >
              <div className="max-w-[720px] px-6 pb-6 text-[16px] leading-relaxed text-muted sm:px-8">{it.a}</div>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

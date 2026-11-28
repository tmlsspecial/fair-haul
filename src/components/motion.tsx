"use client";

import { motion, useMotionValue, useReducedMotion, type Variants } from "motion/react";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Fades content up once as it scrolls into view. Renders final state under reduced motion. */
export function Reveal({ children, delay = 0, className, y = 18 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A grid whose children stagger in when it scrolls into view. */
export function StaggerGrid({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : "hidden"}
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      variants={{ show: { transition: { staggerChildren: 0.08 } } }}
    >
      {children}
    </motion.div>
  );
}

function useHoverCapable() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setOk(mq.matches);
    const on = () => setOk(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return ok;
}

const SPOT = 320;

/**
 * Bento tile with a cursor-following spotlight on the border and surface.
 * Adapted from the 21st.dev "Bento Grid" block (karaui), restyled for FAIR HAUL.
 */
export function SpotlightCard({
  children,
  className = "",
  color = "#FF7A1A",
  dark = false,
}: {
  children: ReactNode;
  className?: string;
  color?: string;
  dark?: boolean;
}) {
  const reduce = useReducedMotion();
  const canHover = useHoverCapable();
  const [hovered, setHovered] = useState(false);
  const x = useMotionValue(-SPOT);
  const y = useMotionValue(-SPOT);
  const onMove = (e: MouseEvent<HTMLElement>) => {
    if (!canHover) return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(e.clientX - r.left - SPOT / 2);
    y.set(e.clientY - r.top - SPOT / 2);
  };
  const item: Variants = {
    hidden: { opacity: 0, y: reduce ? 0 : 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
  };
  const spot = (cls: string) => (
    <motion.span
      aria-hidden
      style={{ x, y, width: SPOT, height: SPOT, background: `radial-gradient(circle closest-side, ${color}, transparent)` }}
      className={`pointer-events-none absolute left-0 top-0 rounded-full ${cls}`}
    />
  );
  return (
    <motion.article
      variants={item}
      onMouseMove={onMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`group/spot relative isolate flex flex-col overflow-hidden rounded-[22px] border ${
        dark ? "border-white/10 bg-white/[0.03] text-white" : "border-line bg-card"
      } ${className}`}
    >
      {canHover ? (
        <>
          <span aria-hidden className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden transition-opacity duration-300 ${hovered ? (dark ? "opacity-[0.14]" : "opacity-[0.09]") : "opacity-0"}`}>
            {spot("")}
          </span>
          <span
            aria-hidden
            className={`pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit] p-px transition-opacity duration-300 [mask-composite:exclude] [mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] ${
              hovered ? "opacity-100" : "opacity-0"
            }`}
          >
            {spot("opacity-90")}
          </span>
        </>
      ) : null}
      {children}
    </motion.article>
  );
}

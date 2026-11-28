"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/**
 * Hero intro: the headline rises in word by word (masked), then the rest of the
 * column follows. Words inside `.text-gradient` keep the gradient. Screen readers
 * get the full headline (SplitText adds an aria-label). Skipped under reduced motion.
 */
export function HeroIntro({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const h1 = ref.current?.querySelector("h1");
        if (!h1) return;
        let split: SplitText | null = null;
        // On a slow connection the CSS failsafe (hero-failsafe in globals.css) has already put the
        // hero on screen. Re-hiding it to play the intro would make the headline blink, so leave it be.
        const tooLate = () =>
          h1.getAnimations().some((a) => (a as CSSAnimation).animationName === "hero-failsafe" && Number(a.currentTime ?? 0) >= 2400);
        if (tooLate()) return;
        document.fonts.ready.then(() => {
          if (tooLate()) return;
          split = SplitText.create(h1, { type: "words", mask: "words", wordsClass: "hero-word" });
          split.words.forEach((w) => {
            if (w.closest(".accent-word")) w.classList.add("accent-word");
          });
          gsap.set(h1, { autoAlpha: 1 });
          const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
          tl.from(split.words, { yPercent: 110, duration: 1.1, stagger: 0.06 });
          // The job-ad promise gets crossed out once it has landed, before the settlement line finishes.
          const strike = h1.querySelector<HTMLElement>(".strike");
          if (strike) tl.fromTo(strike, { "--strike": 0 }, { "--strike": 1, duration: 0.55, ease: "power2.inOut" }, 0.55);
          tl.fromTo(ref.current!.querySelectorAll("[data-intro]"), { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.09 }, 0.5);
        });
        return () => split?.revert();
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={`hero-intro ${className ?? ""}`}>
      {children}
    </div>
  );
}

/**
 * Counts a money/number string up from zero when it scrolls into view ("$1,930", "79", "$73,639").
 * The real value is rendered on the server, so it's correct without JavaScript.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      const m = value.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/);
      if (!el || !m) return;
      const [, prefix, numStr, suffix] = m;
      const target = parseFloat(numStr.replace(/,/g, ""));
      const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
      const fmt = (n: number) => prefix + n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const obj = { n: 0 };
        el.textContent = fmt(0);
        gsap.to(obj, {
          n: target,
          duration: 1.6,
          ease: "power3.out",
          snap: { n: decimals ? 1 / 10 ** decimals : 1 },
          onUpdate: () => {
            el.textContent = fmt(obj.n);
          },
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
        return () => {
          el.textContent = value;
        };
      });
      return () => mm.revert();
    },
    { dependencies: [value] },
  );
  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}

export { gsap, ScrollTrigger, useGSAP };

/**
 * Success badge: ring and disc settle in, then the check draws itself.
 * Purpose: delight, on a once-per-driver moment. Reduced motion shows it finished.
 */
export function SuccessCheck() {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const path = ref.current!.querySelector("path") as SVGPathElement;
        const len = path.getTotalLength();
        gsap
          .timeline({ defaults: { ease: "power3.out" } })
          .from("[data-ring]", { scale: 0.9, opacity: 0, duration: 0.5 })
          .from("[data-disc]", { scale: 0.85, opacity: 0, duration: 0.4, ease: "back.out(2)" }, "-=0.35")
          .fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.45, ease: "power2.out" }, "-=0.1");
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className="flex h-28 w-28 items-center justify-center rounded-full bg-action-soft" data-ring>
      <div data-disc className="flex h-20 w-20 items-center justify-center rounded-full bg-coral text-on-accent ">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12l5 5 9-10" />
        </svg>
      </div>
    </div>
  );
}

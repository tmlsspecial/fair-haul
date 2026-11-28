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
        document.fonts.ready.then(() => {
          split = SplitText.create(h1, { type: "words", mask: "words", wordsClass: "hero-word" });
          split.words.forEach((w) => {
            if (w.closest(".text-gradient")) w.classList.add("text-gradient");
          });
          gsap.set(h1, { autoAlpha: 1 });
          const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
          tl.from(split.words, { yPercent: 110, duration: 1.1, stagger: 0.06 })
            .fromTo(ref.current!.querySelectorAll("[data-intro]"), { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.09 }, "-=0.8");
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

"use client";

import { useEffect, useRef, useState } from "react";
import BrushUnderline from "./BrushUnderline";

const GLASS_SHADOW = [
  "inset 0 1.5px 0.5px 0 rgba(255, 255, 255, 0.55)",
  "inset 0 -1px 0.5px 0 rgba(255, 255, 255, 0.10)",
  "inset 0 0 0 1px rgba(255, 255, 255, 0.22)",
  "0 2px 6px rgba(0, 0, 0, 0.20)",
  "0 6px 20px rgba(0, 0, 0, 0.25)",
  "0 18px 50px rgba(0, 0, 0, 0.40)",
].join(", ");

export default function ComingSoon() {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const reveal = (delayMs: number) => ({
    opacity: visible ? 1 : 0,
    transform: visible ? "translateY(0)" : "translateY(24px)",
    transition: `opacity 900ms ease-out ${delayMs}ms, transform 900ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
  });

  return (
    <section
      ref={ref}
      id="coming-soon"
      className="relative flex min-h-dvh w-full flex-col items-center justify-center px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-24"
    >
      <div className="flex flex-col items-center text-center">
        <h2
          className="font-display font-bold leading-[1.02] tracking-tight"
          style={{ fontSize: "clamp(2.25rem, 8vw, 7.5rem)", ...reveal(0) }}
        >
          <BrushUnderline drawIn={visible}>Something new</BrushUnderline>
          <br />
          <span className="text-white/45">is loading.</span>
        </h2>

        <p
          className="mt-8 max-w-xl font-display text-base leading-relaxed text-white/70 sm:text-lg md:text-xl"
          style={reveal(300)}
        >
          We are building a brand new home for ZUP. Until it lands, our inbox
          is wide open.
        </p>

        <div className="mt-12" style={reveal(450)}>
          <a
            href="mailto:contact@zup.digital"
            className="group relative inline-flex items-center justify-center rounded-full bg-white/[0.08] px-8 py-4 backdrop-blur-[40px] backdrop-saturate-200 backdrop-brightness-110 transition-colors duration-300 hover:bg-white/[0.12]"
            style={{ boxShadow: GLASS_SHADOW }}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-3 top-0 h-1/2 rounded-t-full bg-gradient-to-b from-white/35 via-white/[0.08] to-transparent"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
              style={{ transform: "translateZ(0)" }}
            >
              <span
                className="absolute inset-y-0 -left-full w-full animate-shine bg-gradient-to-r from-transparent via-white/25 to-transparent"
                style={{ willChange: "transform" }}
              />
            </span>
            <span className="relative text-base font-medium text-white">
              contact@zup.digital
            </span>
          </a>
        </div>
      </div>

      <footer
        className="absolute inset-x-0 bottom-0 flex justify-center pb-[max(1.5rem,env(safe-area-inset-bottom))] font-display text-xs text-white/35 sm:text-sm"
        style={reveal(600)}
      >
        © {new Date().getFullYear()} ZUP ENTREPRISE S.R.L. All rights reserved!
      </footer>
    </section>
  );
}

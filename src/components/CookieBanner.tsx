"use client";

import { useEffect, useState } from "react";
import { CONSENT_STORAGE_KEY } from "@/config/analytics";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

// Same liquid-glass edge as the pills in ComingSoon and GlassButton.
const GLASS_SHADOW = [
  "inset 0 1.5px 0.5px 0 rgba(255, 255, 255, 0.55)",
  "inset 0 -1px 0.5px 0 rgba(255, 255, 255, 0.10)",
  "inset 0 0 0 1px rgba(255, 255, 255, 0.22)",
  "0 2px 6px rgba(0, 0, 0, 0.20)",
  "0 6px 20px rgba(0, 0, 0, 0.25)",
  "0 18px 50px rgba(0, 0, 0, 0.40)",
].join(", ");

const BUTTON =
  "rounded-full px-5 py-2 text-sm font-medium transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow";

function readChoice(): string | null {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveChoice(choice: "granted" | "denied") {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Storage blocked (private mode, strict settings): the choice still
    // applies to this page view, the banner just asks again next time.
  }
}

// Asks once for analytics cookies (Google Consent Mode v2). The defaults are
// set to "denied" in the root layout before gtag.js loads; the ad keys stay
// denied for good, the site runs no ads.
export default function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);

  // Static export: the HTML never contains the banner, it only mounts here,
  // for visitors who have not chosen yet.
  useEffect(() => {
    if (readChoice() === null) setOpen(true);
  }, []);

  // Fade and slide in on the frame after mounting.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  if (!open) return null;

  const accept = () => {
    saveChoice("granted");
    window.gtag?.("consent", "update", { analytics_storage: "granted" });
    setOpen(false);
  };

  const decline = () => {
    saveChoice("denied");
    setOpen(false);
  };

  return (
    // Centered at the bottom on phones and tablets; a compact card in the
    // bottom right corner on large screens, clear of the centered ScrollChip
    // on the homepage and the hint line in the game.
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:justify-end lg:px-6 lg:pb-6">
      <section
        aria-label="Cookie consent"
        className="pointer-events-auto flex w-full max-w-sm flex-col items-center gap-4 rounded-[1.75rem] bg-white/[0.08] px-5 py-4 text-center backdrop-blur-[40px] backdrop-saturate-200 backdrop-brightness-110 lg:items-stretch lg:p-5 lg:text-left"
        style={{
          boxShadow: GLASS_SHADOW,
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(16px)",
          transition:
            "opacity 600ms ease-out, transform 600ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <p className="text-balance font-display text-sm leading-snug text-white/75">
          We use cookies to understand how visitors use our site.
        </p>
        <div className="flex shrink-0 gap-2 lg:justify-end">
          <button
            type="button"
            onClick={decline}
            className={`${BUTTON} bg-white/[0.08] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)] hover:bg-white/[0.14]`}
          >
            Decline
          </button>
          <button
            type="button"
            onClick={accept}
            className={`${BUTTON} bg-white text-brand-black hover:bg-white/85`}
          >
            Accept
          </button>
        </div>
      </section>
    </div>
  );
}

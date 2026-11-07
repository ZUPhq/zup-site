import Link from "next/link";
import type { ReactNode, Ref } from "react";

// Same liquid-glass pill as the contact button in ComingSoon.
const GLASS_SHADOW = [
  "inset 0 1.5px 0.5px 0 rgba(255, 255, 255, 0.55)",
  "inset 0 -1px 0.5px 0 rgba(255, 255, 255, 0.10)",
  "inset 0 0 0 1px rgba(255, 255, 255, 0.22)",
  "0 2px 6px rgba(0, 0, 0, 0.20)",
  "0 6px 20px rgba(0, 0, 0, 0.25)",
  "0 18px 50px rgba(0, 0, 0, 0.40)",
].join(", ");

const CLASS =
  "group relative inline-flex items-center justify-center rounded-full bg-white/[0.08] px-8 py-4 backdrop-blur-[40px] backdrop-saturate-200 backdrop-brightness-110 transition-colors duration-300 hover:bg-white/[0.12]";

function Inner({ children }: { children: ReactNode }) {
  return (
    <>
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
        {children}
      </span>
    </>
  );
}

export function GlassLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={CLASS} style={{ boxShadow: GLASS_SHADOW }}>
      <Inner>{children}</Inner>
    </Link>
  );
}

export function GlassButton({
  onClick,
  children,
  ref,
}: {
  onClick: () => void;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={CLASS}
      style={{ boxShadow: GLASS_SHADOW }}
    >
      <Inner>{children}</Inner>
    </button>
  );
}

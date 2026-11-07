import type { Metadata } from "next";
import Link from "next/link";
import StaticGradient from "@/components/StaticGradient";
import BrushUnderline from "@/components/BrushUnderline";
import { GlassLink } from "@/components/GlassButton";

export const metadata: Metadata = {
  title: "Wrong link | ZUP",
  robots: { index: false },
};

// Static 404 page (out/404.html). No WebGL, so it loads instantly anywhere.
export default function NotFound() {
  return (
    <>
      <StaticGradient />
      <main className="relative flex min-h-dvh w-full flex-col items-center justify-center px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-24 text-center">
        <Link
          href="/"
          aria-label="ZUP home"
          className="absolute left-1/2 top-[max(1.75rem,env(safe-area-inset-top))] flex -translate-x-1/2 items-center gap-[0.07em] text-[2rem] sm:text-[2.4rem]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {/* lightning-white.svg: the bolt cropped to its own bounds, so it
              sits at the same height and spacing as in the 3D logo. */}
          <img src="/lightning-white.svg" alt="" className="h-[1em] w-auto" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-rest.svg" alt="" className="h-[1em] w-auto" />
        </Link>

        <span className="font-display text-sm font-medium text-white/45 sm:text-base">
          Error 404
        </span>

        <h1
          className="mt-6 font-display font-bold leading-[1.02] tracking-tight"
          style={{ fontSize: "clamp(2.5rem, 9vw, 7.5rem)" }}
        >
          <BrushUnderline drawIn>Wrong</BrushUnderline> link.
        </h1>

        <p className="mt-8 max-w-xl font-display text-base leading-relaxed text-white/70 sm:text-lg md:text-xl">
          The page you are looking for does not exist or has moved. Since you
          are already here, how about a quick round?
        </p>

        <div className="mt-12 flex flex-col items-center gap-6">
          <GlassLink href="/play/">Bored?</GlassLink>
          <Link
            href="/"
            className="font-display text-sm text-white/55 underline-offset-4 transition-colors hover:text-white hover:underline sm:text-base"
          >
            Back to the homepage
          </Link>
        </div>
      </main>
    </>
  );
}

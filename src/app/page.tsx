import { preload } from "react-dom";
import ShaderBackground from "@/components/ShaderBackground";
import LightningModel from "@/components/LightningModelLazy";
import Hero from "@/components/Hero";
import Statement from "@/components/Statement";
import ComingSoon from "@/components/ComingSoon";
import LogoHomeButton from "@/components/LogoHomeButton";
import { HeroScrollProvider } from "@/hooks/useHeroScroll";

export default function Home() {
  // Start the environment map download together with the JS instead of after
  // hydration. URL and crossOrigin must match what three's loader requests.
  preload("/hdr/city.hdr", { as: "fetch", crossOrigin: "anonymous" });
  return (
    <>
      <ShaderBackground />
      <HeroScrollProvider rangeVh={1.4} transitVh={0.6}>
        <LightningModel />
        <LogoHomeButton />
        <main className="relative min-h-screen">
          <Hero />
          <Statement />
          <ComingSoon />
        </main>
      </HeroScrollProvider>
    </>
  );
}

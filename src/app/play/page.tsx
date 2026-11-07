import type { Metadata } from "next";
import StaticGradient from "@/components/StaticGradient";
import SpaceGame from "@/components/game/SpaceGame";

export const metadata: Metadata = {
  title: "Bored? | ZUP",
  robots: { index: false },
};

export default function PlayPage() {
  return (
    <>
      <StaticGradient />
      <SpaceGame />
    </>
  );
}

"use client";

import dynamic from "next/dynamic";
import { MOBILE_QUERY, useIsMobile } from "@/hooks/useIsMobile";
import StaticGradient from "./StaticGradient";

// Desktop-only: start downloading the shader chunk right away.
const loadLayer = () => import("./ShaderGradientLayer");
if (typeof window !== "undefined" && !window.matchMedia(MOBILE_QUERY).matches) {
  void loadLayer();
}
const ShaderGradientLayer = dynamic(loadLayer, {
  ssr: false,
  loading: StaticGradient,
});

export default function ShaderBackground() {
  const isMobile = useIsMobile();
  if (isMobile) return <StaticGradient />;
  return <ShaderGradientLayer />;
}

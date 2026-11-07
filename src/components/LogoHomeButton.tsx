"use client";

import { useHeroScroll } from "@/hooks/useHeroScroll";

// Invisible click target over the 3D logo once it has landed at the top of
// the viewport (the WebGL canvas itself ignores pointer events). Clicking it
// scrolls back to the start of the site. Box sizes are in viewport-height
// units, derived from NAVBAR_Y / NAVBAR_HEIGHT in LightningModel (camera
// fov 45 at z=5 shows ~4.14 world units of height).
export default function LogoHomeButton() {
  const { transit } = useHeroScroll();
  const active = transit > 0.95;

  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="logo-home-button fixed left-1/2 z-50 -translate-x-1/2 cursor-pointer rounded-xl"
      style={{
        pointerEvents: active ? "auto" : "none",
        visibility: active ? "visible" : "hidden",
      }}
    />
  );
}

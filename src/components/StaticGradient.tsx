// Static CSS gradient that approximates the live shader (desktop). Used on
// phones instead of the WebGL shader, while the shader loads on desktop, and as
// the background of the 404 and game pages.
//
// Calibrated on screenshots of the desktop shader over time: mostly near-black,
// with a warm gold-orange halo drifting on the right side, peaking around
// rgb(58, 41, 2), plus the shader's film grain (an SVG noise tile).
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.06 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export const STATIC_GRADIENT_STYLE: React.CSSProperties = {
  background: [
    GRAIN,
    "radial-gradient(ellipse 75% 55% at 100% 80%, rgba(255, 180, 10, 0.2), transparent 70%)",
    "radial-gradient(ellipse 60% 40% at 95% 10%, rgba(255, 180, 10, 0.08), transparent 70%)",
    "#020202",
  ].join(", "),
};

export default function StaticGradient() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      style={STATIC_GRADIENT_STYLE}
    />
  );
}

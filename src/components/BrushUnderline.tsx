// Yellow handdrawn underline with outer glow, rendered inline so the word's
// baseline lines up with the surrounding text. Sweeps in from the left when
// `drawIn` turns true. Shared by Statement ("creative") and ComingSoon.
export default function BrushUnderline({
  drawIn,
  children,
}: {
  drawIn: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className="relative inline-block whitespace-nowrap px-[0.05em]">
      {children}
      <svg
        aria-hidden
        viewBox="0 0 200 20"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-[0.02em] h-[0.18em] w-full"
        style={{
          transform: drawIn ? "scaleX(1)" : "scaleX(0)",
          transformOrigin: "left center",
          transition: "transform 800ms cubic-bezier(0.22, 1, 0.36, 1)",
          filter:
            "drop-shadow(0 0 6px rgba(255, 213, 0, 0.7)) drop-shadow(0 0 14px rgba(255, 213, 0, 0.45))",
        }}
      >
        <path
          d="M 2 8 Q 30 3 70 5 T 130 6 T 196 8 Q 202 11 196 15 Q 130 17 70 14 T 2 12 Q -2 10 2 8 Z"
          fill="#ffd500"
        />
      </svg>
    </span>
  );
}

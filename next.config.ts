import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: `npm run build` writes a plain HTML/CSS/JS site to `out/`,
  // ready to upload to public_html on Hosterion (no Node needed there).
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;

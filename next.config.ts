import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully client-side app (all PID resolution happens in the browser), so a
  // static export can be hosted anywhere, e.g. on GitHub Pages.
  output: "export",
  images: { unoptimized: true },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

import type { NextConfig } from "next";

// ===========================================================================
// Trap Quest — Next.js config
// ===========================================================================
// We export the build statically (`output: 'export'`) so it can be bundled
// into a Tauri desktop app (Windows/macOS/Linux .exe/.app/.AppImage).
// The game is fully client-side (Canvas + localStorage + Web Audio), so no
// SSR or server routes are needed.
// ===========================================================================

const isTauri = process.env.TAURI_ENV_PLATFORM !== undefined;

const nextConfig: NextConfig = {
  // Static export — produces a self-contained /out folder with HTML/CSS/JS
  // that Tauri's WebView2 can load directly via the asset:// protocol.
  output: "export",

  // Tauri serves assets from a custom protocol origin. Disable the
  // Image Optimization server (incompatible with static export) and use
  // unoptimized images instead.
  images: {
    unoptimized: true,
  },

  // Required for static export — no runtime config allowed.
  // (We can use NEXT_PUBLIC_* env vars at build time though.)
  trailingSlash: true,

  // Static export doesn't support rewrites/redirects from this file; the
  // Tauri WebView2 handles routing internally.
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: [
    "*.space-z.ai",
    "localhost",
    "127.0.0.1",
    "tauri.localhost",
    "asset.localhost",
  ],
};

export default nextConfig;

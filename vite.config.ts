import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// PWA (installable app). Only the built app shell (JS/CSS/HTML/fonts/icons) is cached.
// API calls (/api, api-*.edvanz.co), WordPress CMS, Razorpay, GTM and Meta Pixel are
// NOT intercepted — they always go straight to the network exactly as before.
const pwaPlugin = VitePWA({
  registerType: "prompt",
  injectRegister: false, // registered manually in src/lib/pwa-register.ts
  includeAssets: ["icons/apple-touch-icon-180x180.png"],
  manifest: {
    id: "/",
    name: "Edvanz",
    short_name: "Edvanz",
    description:
      "Learn in-demand IT, software & programming skills with Edvanz. Courses, live classes, quizzes and more.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#ffffff",
    theme_color: "#2563EB",
    lang: "en",
    categories: ["education"],
    icons: [
      { src: "/icons/pwa-64x64.png", sizes: "64x64", type: "image/png" },
      { src: "/icons/pwa-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/maskable-icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  },
  workbox: {
    // .woff is only a fallback for very old browsers (which don't support PWAs anyway)
    globPatterns: ["**/*.{js,css,html,woff2}", "icons/*.png"],
    // main bundle is ~2.7 MB, allow precaching it
    maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
    cleanupOutdatedCaches: true,
    navigateFallback: "/index.html",
    navigateFallbackDenylist: [
      /^\/api(\/|$)/,
      /^\/wp-json(\/|$)/,
      // real files such as /sitemap.xml, /robots.txt, /captions/x.vtt
      /\/[^/?]+\.[^/?]+$/,
    ],
  },
  devOptions: {
    enabled: false, // `npm run dev` behaves exactly as before
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const targetApiUrl = env.VITE_API_URL || "https://api-dev.edvanz.co/api";
  const proxyTarget = targetApiUrl.startsWith("http")
    ? new URL(targetApiUrl).origin
    : "https://api-dev.edvanz.co";

  const wpApiUrl =
    env.VITE_WORDPRESS_API_BASE_URL || "https://cms.edvanz.co/wp-json/edvanz/v1";
  const wpProxyTarget = wpApiUrl.startsWith("http")
    ? new URL(wpApiUrl).origin
    : "http://edvanz-cms.local";

  return {
    server: {
      host: "::",
      port: 3000,
      hmr: {
        overlay: false,
      },
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
        },
        "/wp-json": {
          target: wpProxyTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    plugins: [react(), mode === "development" && componentTagger(), pwaPlugin].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      target: ["es2020", "safari14", "ios14"],
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            "vendor-react": ["react", "react-dom", "react-router-dom"],
            "vendor-ui": [
              "@radix-ui/react-dialog",
              "@radix-ui/react-dropdown-menu",
              "@radix-ui/react-popover",
              "@radix-ui/react-select",
              "@radix-ui/react-tabs",
              "@radix-ui/react-tooltip",
            ],
            "vendor-motion": ["framer-motion"],
            "vendor-charts": ["recharts"],
            "vendor-pdf": ["jspdf"],
            "vendor-excel": ["xlsx"],
          },
        },
      },
    },
  };
});

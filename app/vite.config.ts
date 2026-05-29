import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons/*.png"],
      // Precache the app shell + every sign SVG so study mode works fully offline.
      // Question images (~8.6MB of JPGs) are NOT precached — that would bloat
      // every install/update. They're runtime-cached (CacheFirst) so each image
      // is stored the first time it's shown and then available offline.
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith("/questions/"),
            handler: "CacheFirst",
            options: {
              cacheName: "question-images",
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        name: "תמרורים — תרגול תאוריה",
        short_name: "תמרורים",
        description:
          "אפליקציה ללימוד ותרגול תמרורי ישראל לקראת מבחן התאוריה.",
        lang: "he",
        dir: "rtl",
        start_url: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#FBFBF9",
        theme_color: "#1E5DDB",
        categories: ["education"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icons/icon-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
});

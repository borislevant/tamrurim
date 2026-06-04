import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";
import fs from "node:fs";

// GitHub Pages serves this project at https://<user>.github.io/tamrurim/, so the
// production build needs base "/tamrurim/". Dev keeps base "/" so local dev and
// the Preview tooling are unaffected.
export default defineConfig(({ command }) => {
  const base = command === "build" ? "/tamrurim/" : "/";
  return {
    base,
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
    plugins: [
      react(),
      // GitHub Pages has no SPA rewrite: a hard load of /tamrurim/manual/x would
      // 404. Copying index.html -> 404.html makes Pages serve the app for any
      // unknown path; react-router (basename-aware) then resolves the route.
      {
        name: "spa-404-fallback",
        apply: "build",
        closeBundle() {
          const dist = path.resolve(__dirname, "dist");
          const index = path.join(dist, "index.html");
          if (fs.existsSync(index)) {
            fs.copyFileSync(index, path.join(dist, "404.html"));
          }
        },
      },
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.svg", "icons/*.png"],
        // Precache the app shell + every sign SVG so study mode works fully
        // offline. Question images (~8.6MB of JPGs) are NOT precached — that
        // would bloat every install/update. They're runtime-cached (CacheFirst)
        // so each image is stored the first time it's shown, then available
        // offline.
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              // base-agnostic so it matches both "/questions/" and
              // "/tamrurim/questions/".
              urlPattern: ({ url }) => url.pathname.includes("/questions/"),
              handler: "CacheFirst",
              options: {
                cacheName: "question-images",
                expiration: {
                  maxEntries: 600,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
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
          // Scope/start under the deploy base so the installed PWA opens the app.
          scope: base,
          start_url: base,
          display: "standalone",
          orientation: "portrait",
          background_color: "#FBFBF9",
          theme_color: "#1E5DDB",
          categories: ["education"],
          icons: [
            { src: `${base}icons/icon-192.png`, sizes: "192x192", type: "image/png" },
            { src: `${base}icons/icon-512.png`, sizes: "512x512", type: "image/png" },
            {
              src: `${base}icons/icon-maskable.png`,
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
      }),
    ],
  };
});

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: "script",
      workbox: {
        skipWaiting: false,
        clientsClaim: false,
        globPatterns: ["**/*.{js,css,html,woff2,webp,mp3,png}"],
      },
      manifest: {
        name: "Clash de la Dehesa",
        short_name: "Dehesa",
        theme_color: "#20394e",
        background_color: "#20394e",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: "/icon" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// Card art is served from this site's own address (/card-art/...) so it can be drawn into
// downloadable images. On Vercel a rewrite in vercel.json does this; locally this proxy does.
const cardArt = {
  "/card-art": {
    target: "https://world.digimoncard.com",
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/card-art/, "/images/cardlist/card"),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Untitled UI components import from "@/..."
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src/uui") } },
  server: { proxy: cardArt },
  preview: { proxy: cardArt },
});

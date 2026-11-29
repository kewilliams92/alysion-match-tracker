import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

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
  server: { proxy: cardArt },
  preview: { proxy: cardArt },
});

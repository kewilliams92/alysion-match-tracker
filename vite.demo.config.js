// Builds the self-contained tour demo (dist-demo/), used for previews only; not deployed.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  publicDir: false,
  define: { "import.meta.env.VITE_DEMO": JSON.stringify("1") },
  build: { outDir: "dist-demo", emptyOutDir: true, rollupOptions: { input: "demo.html" } },
});

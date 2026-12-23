import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  build: { assetsInlineLimit: 0, sourcemap: false },
  server: { proxy: { "/api": { target: "http://localhost:8787", ws: true } } },
});

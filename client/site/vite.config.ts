import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { devPages } from "./prerender/dev-pages.ts";

export default defineConfig({
  plugins: [react(), devPages()],
  build: { assetsInlineLimit: 0 },
});

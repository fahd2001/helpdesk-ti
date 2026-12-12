import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : le même build fonctionne sur GitHub Pages (sous /helpdesk-ti/) et en local.
  base: "./",
  resolve: {
    alias: {
      "@helpdesk/core": fileURLToPath(new URL("../../packages/core/src/index.ts", import.meta.url)),
    },
  },
  server: {
    proxy: { "/api": "http://localhost:4000" },
  },
});

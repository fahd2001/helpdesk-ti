import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  target: "node20",
  outDir: "dist",
  clean: true,
  // Le cœur métier est du TypeScript non compilé : on l'intègre au paquet final.
  noExternal: ["@helpdesk/core"],
});

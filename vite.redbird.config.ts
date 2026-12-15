import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Red Bird Diaries: built to dist-redbird/, served beneath /redbird/ on the shared site.
export default defineConfig({
  root: here("./redbird"),
  base: "/redbird/",
  plugins: [react()],
  publicDir: here("./redbird/public"),
  build: { outDir: here("./dist-redbird"), emptyOutDir: true, assetsInlineLimit: 0 },
  server: { port: 5174 },
});

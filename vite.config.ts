import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Two ways to build:
//   npm run build       one self contained dist/index.html, with nothing beside it
//   npm run build:web   dist-web/, served beneath /aspadas/ on the shared site,
//                       with fonts, scripts and the Warlord's worker as files
export default defineConfig(({ mode }) => {
  const web = mode === "web";
  return {
    base: web ? "/aspadas/" : "./",
    plugins: web ? [react()] : [react(), viteSingleFile()],
    resolve: { alias: { "@warlord": here(web ? "./src/ai/warlord-file.ts" : "./src/ai/warlord-inline.ts") } },
    build: web ? { outDir: "dist-web", assetsInlineLimit: 0 } : {},
    worker: { format: "es" as const },
  };
});

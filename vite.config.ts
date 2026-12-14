import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Builds the whole game into one self-contained dist/index.html (no external assets).
export default defineConfig({
  base: "./",
  plugins: [react(), viteSingleFile()],
});

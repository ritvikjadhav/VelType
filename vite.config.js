import { defineConfig } from "vite";
import { readdirSync, cpSync } from "node:fs";

export default defineConfig({
  // every page in the project root is built
  build: { rollupOptions: { input: readdirSync(".").filter(f => f.endsWith(".html")) } },
  // your js/ files are classic scripts, so copy them into the site unchanged
  plugins: [{ name: "copy-js", closeBundle() { cpSync("js", "dist/js", { recursive: true }); } }]
});

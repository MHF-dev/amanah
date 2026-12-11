import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Emits sw.js with the full list of built files, so the whole app is cached
 * on first visit and works offline afterwards.
 */
function serviceWorker(): Plugin {
  return {
    name: "amanah-sw",
    apply: "build",
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith(".map") && !f.endsWith(".woff") && f !== "sw.js");
      const publicFiles = readdirSync(new URL("./public", import.meta.url));
      const files = [...new Set([...built, ...publicFiles])];
      const precache = ["./", ...files.map((f) => `./${f}`)];
      const version = createHash("sha256").update(precache.join("\n")).digest("hex").slice(0, 12);
      const template = readFileSync(new URL("./src/sw-template.js", import.meta.url), "utf8");
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: template.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(precache)),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  base: "./",
});

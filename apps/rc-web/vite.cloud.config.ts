import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig, type Plugin } from "vite";

const ICONS = [
  "apple-touch-icon.png",
  "favicon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
];

/**
 * The files of `public/` this site shares with the Remote Control page. The
 * rest there, such as its response headers, belongs to that page alone.
 */
function siteFiles(): Plugin {
  const read = (name: string) =>
    readFileSync(new URL(`public/${name}`, import.meta.url));
  return {
    name: "pine-cloud-site-files",
    // The host looks for the page at the root of the site.
    enforce: "post",
    generateBundle(_, bundle) {
      const page = bundle["cloud.html"];
      if (page) page.fileName = "index.html";
      for (const fileName of ICONS)
        this.emitFile({ type: "asset", fileName, source: read(fileName) });
      const manifest = JSON.parse(
        read("manifest.webmanifest").toString("utf8"),
      ) as Record<string, unknown>;
      this.emitFile({
        type: "asset",
        fileName: "manifest.webmanifest",
        source: JSON.stringify({
          ...manifest,
          name: "Pine Cloud",
          short_name: "Pine Cloud",
        }),
      });
    },
  };
}

// The page around Pine in the cloud: signing in, starting, and the way back
// to the Remote Control page. It is built from the same parts as that page
// and deployed on its own, with the service that runs Pine.
export default defineConfig({
  plugins: [vue(), tailwindcss(), siteFiles()],
  publicDir: false,
  resolve: {
    alias: { "@": fileURLToPath(new URL("src", import.meta.url)) },
  },
  build: {
    target: "es2022",
    outDir: "dist-cloud",
    rollupOptions: { input: "cloud.html" },
  },
});

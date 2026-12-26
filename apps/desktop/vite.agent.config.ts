import { defineConfig } from "vite";
import { cpSync, mkdirSync } from "node:fs";
import { builtinModules, createRequire } from "node:module";
import path from "node:path";
import { renamePiVccRecallTool } from "./vite.pi-vcc-recall";

const adapterRoot = path.dirname(
  createRequire(import.meta.url).resolve("pi-mcp-adapter"),
);

// The headless server build puts the worker beside its own entry.
function outputDirectory(mode: string): string {
  return (
    process.env.PINE_AGENT_OUT_DIR ??
    (mode === "production" ? ".vite/agent-build" : ".vite/build")
  );
}

// Pi is ESM-only and relies on `import.meta.url`. Keep the isolated agent
// process and all of its chunks in ESM instead of emitting runtime `require()`
// calls or rewriting Pi's module metadata for CommonJS.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [
    renamePiVccRecallTool(),
    {
      name: "copy-pi-mcp-adapter-assets",
      transform(source, id) {
        if (id.endsWith("/pi-mcp-adapter/mcp-code.ts")) {
          // The adapter launches this as a Node worker. Vite's asset transform
          // otherwise rebundles it for browsers and strips Node built-ins.
          return source.replace(
            'new URL("./mcp-script-worker.mjs", import.meta.url)',
            'new URL("./mcp-script-worker.mjs", "" + import.meta.url)',
          );
        }
        if (
          id.endsWith("/pi-mcp-adapter/mcp-auth.ts") ||
          id.endsWith("/pi-mcp-adapter/secure-keyring.ts")
        ) {
          // Keep the recovery helper as a real file for Node's keyring path.
          return source.replaceAll(
            /new URL\((["'])\.\/mcp-keyring-helper\.cjs\1, import\.meta\.url\)/g,
            'new URL("./mcp-keyring-helper.cjs", "" + import.meta.url)',
          );
        }
      },
      closeBundle() {
        const output = path.resolve(outputDirectory(mode));
        mkdirSync(path.join(output, "skills", "mcp-scripting"), {
          recursive: true,
        });
        for (const asset of [
          "app-bridge.bundle.js",
          "mcp-keyring-helper.cjs",
          "mcp-script-worker.mjs",
        ]) {
          cpSync(path.join(adapterRoot, asset), path.join(output, asset));
        }
        cpSync(
          path.join(adapterRoot, "skills", "mcp-scripting", "SKILL.md"),
          path.join(output, "skills", "mcp-scripting", "SKILL.md"),
        );
      },
    },
  ],
  build: {
    // Keep the production worker separate from Forge's concurrent main/preload
    // builds; the packaging hook copies it into the final shared build folder.
    outDir: outputDirectory(mode),
    lib: {
      entry: {
        agent: "src/agent.ts",
        // Started as a worker thread by path, so it needs a name of its own.
        "image-codec-worker": "src/agent/media/image-codec-worker.mts",
      },
      fileName: (_format, name) => `${name}.mjs`,
      formats: ["es"],
    },
    rollupOptions: {
      external: [
        "@anthropic-ai/sandbox-runtime",
        // Native search library loaded through ffi-rs.
        "@ff-labs/fff-node",
        "@earendil-works/pi-ai",
        "@earendil-works/pi-coding-agent",
        "@napi-rs/keyring",
        // WebAssembly codecs, each reading its .wasm file beside it.
        /^@jsquash\/webp\//,
        "@silvia-odwyer/photon-node",
        // cross-spawn is CommonJS and calls require("child_process") at runtime.
        // Leave it to Node's CJS loader instead of wrapping it in ESM chunks.
        "cross-spawn",
        "yaml",
        // Optional native MCP Apps viewer. The adapter falls back to a browser
        // when glimpseui is not installed.
        "glimpseui",
        ...builtinModules,
        // This bundle runs in Electron's Node-enabled utility process. Vite's
        // browser externalization otherwise replaces Node built-ins with empty
        // shims (for example, AsyncLocalStorage becomes undefined).
        /^node:/,
      ],
      output: {
        // Rolldown's CommonJS bridge still needs require() for some bundled
        // Node dependencies. ESM utility-process chunks have no global require.
        banner:
          'import { createRequire as __pineCreateRequire } from "node:module";\nglobalThis.require ??= __pineCreateRequire(import.meta.url);',
        chunkFileNames: "[name]-[hash].mjs",
      },
    },
  },
}));

// @vitest-environment node
import path from "node:path";
import { build, type Rolldown } from "vite";
import { expect, it } from "vitest";

/**
 * The windows are sandboxed: their preload script can load nothing but
 * Electron, and fails as a whole otherwise, which leaves Pine unreachable.
 */
it("builds a preload script that loads nothing but Electron", async () => {
  const built = (await build({
    configFile: false,
    logLevel: "silent",
    root: path.resolve(import.meta.dirname, "../../.."),
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "../..") } },
    build: {
      write: false,
      minify: false,
      lib: { entry: "src/preload.ts", formats: ["cjs"] },
      rolldownOptions: { external: ["electron", /^node:/] },
    },
  })) as Rolldown.RolldownOutput[];
  const loaded = built
    .flatMap(({ output }) => output)
    .flatMap((file) =>
      file.type === "chunk" ? [...file.imports, ...file.dynamicImports] : [],
    );
  expect([...new Set(loaded)]).toEqual(["electron"]);
});

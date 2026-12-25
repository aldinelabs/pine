import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compileTypst, splitTypstPages } from "../typst";

const modules = path.resolve(
  import.meta.dirname,
  "../../../../../node_modules",
);
const assets = {
  ".otf": path.join(modules, "@file-viewer/renderer-typst/assets/fonts"),
  ".ttf": path.join(modules, "@file-viewer/renderer-typst/assets/fonts"),
  ".woff2": path.resolve(import.meta.dirname, "../../assets/fonts"),
};

function assetPath(url: string): string {
  const name = path.basename(url.split("?")[0]);
  if (name === "typst_ts_web_compiler_bg.wasm")
    return path.join(modules, "@myriaddreamin/typst-ts-web-compiler/pkg", name);
  if (name === "typst_ts_renderer_bg.wasm")
    return path.join(modules, "@myriaddreamin/typst-ts-renderer/pkg", name);
  return path.join(assets[path.extname(name) as keyof typeof assets], name);
}

/** The app's page refuses code built from text; Node does not, so refuse it here. */
function refuseEval(): never {
  throw new EvalError("Refused by the Content Security Policy.");
}

describe("Typst under the app's Content Security Policy", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "Function",
      new Proxy(Function, { construct: refuseEval, apply: refuseEval }),
    );
    vi.stubGlobal(
      "fetch",
      async (input: string | URL) =>
        new Response(new Uint8Array(await readFile(assetPath(String(input))))),
    );
    // Only browsers stream-compile a response; the modules fall back to this.
    vi.stubGlobal(
      "WebAssembly",
      Object.create(WebAssembly, {
        instantiateStreaming: { value: undefined },
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.doUnmock("woff2-encoder/decompress");
    vi.resetModules();
  });

  it("compiles a document with Chinese text and math", async () => {
    const pages = splitTypstPages(
      await compileTypst("= Typst 标题\nHello $x^2$ world"),
    );
    expect(pages).toHaveLength(1);
    expect(pages[0].svg).toContain("<path");
  }, 15_000);

  it("reports the compiler's message for a document with errors", async () => {
    await expect(compileTypst("#let x = ")).rejects.toThrow(/expected/);
  }, 15_000);

  it("fails instead of waiting when the font decoder cannot start", async () => {
    vi.resetModules();
    vi.spyOn(WebAssembly, "instantiate").mockRejectedValue(
      new Error("no WebAssembly"),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fresh = await import("../typst");
    await expect(fresh.compileTypst("中文")).rejects.toThrow();
  }, 15_000);
});

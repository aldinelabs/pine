// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pruneCadCompatibility, shareAssets } from "../sharedAssets";

let root = "";
const write = (name: string, content: string) => {
  const file = path.join(root, name);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
};
const read = (name: string) => readFileSync(path.join(root, name), "utf8");
const exists = (name: string) => existsSync(path.join(root, name));

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "pine-shared-assets-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("shareAssets", () => {
  it("points chunks and stylesheets at the published file", () => {
    write("file-viewer/vendor/ppt/font.otf", "font");
    write("assets/font-Abc1.otf", "font");
    write("assets/ppt.js", 'new URL("font-Abc1.otf",import.meta.url)');
    write("assets/app.css", "src:url(./font-Abc1.otf)");
    expect(shareAssets(root, "file-viewer", 0)).toEqual([
      "assets/font-Abc1.otf",
    ]);
    expect(exists("assets/font-Abc1.otf")).toBe(false);
    expect(read("assets/ppt.js")).toBe(
      'new URL("../file-viewer/vendor/ppt/font.otf",import.meta.url)',
    );
    expect(read("assets/app.css")).toBe(
      "src:url(../file-viewer/vendor/ppt/font.otf)",
    );
  });

  it("keeps a copy that differs, or that something names another way", () => {
    write("file-viewer/a.wasm", "same");
    write("file-viewer/b.wasm", "1234");
    write("assets/a-1.wasm", "same");
    write("assets/b-1.wasm", "5678");
    write(
      "assets/index.js",
      'f("a-1.wasm");g("assets/a-1.wasm");h("b-1.wasm")',
    );
    expect(shareAssets(root, "file-viewer", 0)).toEqual([]);
    expect(exists("assets/a-1.wasm")).toBe(true);
  });
});

it("drops only the CAD files the versioned folder repeats", () => {
  write("cad/lib.wasm", "same");
  write("cad/other.js", "old");
  write("cad/0.8.3/lib.wasm", "same");
  write("cad/0.8.3/other.js", "new");
  pruneCadCompatibility(path.join(root, "cad"));
  expect(exists("cad/lib.wasm")).toBe(false);
  expect(exists("cad/other.js")).toBe(true);
  expect(exists("cad/0.8.3/lib.wasm")).toBe(true);
});

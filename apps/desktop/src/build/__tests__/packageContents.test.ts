import { describe, expect, it } from "vitest";
import { isOmittedFile, isOmittedPackage } from "../packageContents";

const mac = { platform: "darwin", arch: "arm64" };
const windows = { platform: "win32", arch: "x64" };
const pi = "@earendil-works/pi-coding-agent";
const sandbox = "@anthropic-ai/sandbox-runtime";

describe("isOmittedPackage", () => {
  it.each(["recheck-jar", "recheck-macos-arm64", "recheck-windows-x64"])(
    "leaves out %s, which cannot start from app.asar",
    (name) => expect(isOmittedPackage(name)).toBe(true),
  );

  it("leaves out type packages and keeps the rest", () => {
    expect(isOmittedPackage("@types/node")).toBe(true);
    expect(isOmittedPackage("recheck")).toBe(false);
    expect(isOmittedPackage("typebox")).toBe(false);
  });
});

describe("isOmittedFile", () => {
  it.each([
    "openai/index.d.ts",
    "openai/index.d.mts",
    "openai/src/index.ts",
    "openai/index.js.map",
    "openai/index.d.ts.map",
    "a/node_modules/zod/src/v4/core/api.ts",
    `${pi}/dist/bundle/cli.js`,
  ])("leaves out %s", (file) => expect(isOmittedFile(file, mac)).toBe(true));

  it.each([
    "openai/index.mjs",
    "openai/LICENSE",
    "openai/README.md",
    "openai/package.json",
    "protobufjs/google/api/http.proto",
    `${pi}/dist/index.js`,
    `${pi}/docs/extensions.md`,
    `${pi}/examples/extensions/hello.ts`,
    `${sandbox}/vendor/java-proxy-agent/srt-proxy-agent.jar`,
  ])("keeps %s", (file) => expect(isOmittedFile(file, mac)).toBe(false));

  it("ships a sandbox helper only to the platform it runs on", () => {
    const shipped = (target: typeof mac) =>
      [
        "srt-win/x64/srt-win.exe",
        "srt-win/arm64/srt-win.exe",
        "seccomp/x64/apply-seccomp",
        "seccomp/arm64/apply-seccomp",
      ].filter((file) => !isOmittedFile(`${sandbox}/vendor/${file}`, target));
    expect(shipped(mac)).toEqual([]);
    expect(shipped(windows)).toEqual(["srt-win/x64/srt-win.exe"]);
    expect(shipped({ platform: "linux", arch: "arm64" })).toEqual([
      "seccomp/arm64/apply-seccomp",
    ]);
  });
});

import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { copyPathFor, isSafePath, isWritablePath } from "../paths";
import { CACHE_TAG_CONTENT } from "../rules";
import { walkFolders } from "../scan";
import type { SyncChoice } from "../types";

let root = "";
afterEach(() => rm(root, { recursive: true, force: true }));

async function walk(
  files: Record<string, string>,
  choices: Record<string, SyncChoice> = {},
  tracked: string[] = [],
) {
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), "pine-rules-")));
  for (const [name, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), content);
  }
  const result = await walkFolders({
    folders: [{ id: "f", path: root }],
    choices: new Map(Object.entries(choices)),
    isTracked: (path) => tracked.includes(path),
    trackedPaths: tracked,
  });
  return {
    files: [...result.files.keys()].map((name) => name.slice(2)).sort(),
    skipped: Object.fromEntries(
      [...result.skipped.values()]
        .map(({ path, reason }) => [path.slice(2), reason] as const)
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
  };
}

const named = (...names: string[]) =>
  Object.fromEntries(names.map((name) => [name, "x"]));

describe("what is left out", () => {
  it("leaves out dependencies, caches and what the system leaves behind", async () => {
    expect(
      await walk(
        named(
          "node_modules/a/index.js",
          "src/__pycache__/a.pyc",
          ".git/config",
          ".DS_Store",
          "~$Report.docx",
          "movie.mp4.crdownload",
          "Report.docx",
          "notes.tmp",
        ),
      ),
    ).toEqual({
      files: ["Report.docx", "notes.tmp"],
      skipped: {
        ".DS_Store": "temporary",
        ".git": "temporary",
        "movie.mp4.crdownload": "temporary",
        node_modules: "rebuildable",
        "src/__pycache__": "rebuildable",
        "~$Report.docx": "temporary",
      },
    });
  });

  it("needs a reason to take a folder for build results", async () => {
    expect(
      await walk({
        ...named(
          "photos/build/house.jpg",
          "web/package.json",
          "web/dist/app.js",
          "web/bin/run.js",
          "rust/Cargo.toml",
          "rust/target/app",
          "sales/target/2026.xlsx",
          "net/App.csproj",
          "net/bin/App.dll",
          "env/pyvenv.cfg",
          "env/lib/a.py",
        ),
        "cached/CACHEDIR.TAG": CACHE_TAG_CONTENT,
        "cached/x": "x",
      }),
    ).toEqual({
      files: [
        "net/App.csproj",
        "photos/build/house.jpg",
        "rust/Cargo.toml",
        "sales/target/2026.xlsx",
        "web/bin/run.js",
        "web/package.json",
      ],
      skipped: {
        cached: "rebuildable",
        env: "rebuildable",
        "net/bin": "rebuildable",
        "rust/target": "rebuildable",
        "web/dist": "rebuildable",
      },
    });
  });

  it("looks for passwords, and tells keys from presentations", async () => {
    expect(
      await walk({
        ...named(".env", ".env.local", ".env.example", "id_ed25519", "a.p12"),
        "talk.key": "PK\u0003\u0004",
        "server.key": "-----BEGIN PRIVATE KEY-----",
        "ca.pem": "-----BEGIN CERTIFICATE-----",
        ".npmrc": "//registry/:_authToken=abc",
        "app/.npmrc": "save-exact=true",
      }),
    ).toEqual({
      files: [".env.example", "app/.npmrc", "ca.pem", "talk.key"],
      skipped: {
        ".env": "secret",
        ".env.local": "secret",
        ".npmrc": "secret",
        "a.p12": "secret",
        id_ed25519: "secret",
        "server.key": "secret",
      },
    });
  });

  it("follows the project's own rules, the nearest first", async () => {
    expect(
      await walk({
        ".gitignore": "*.log\n/data/\n",
        "a.log": "x",
        "data/x": "x",
        "sub/data/x": "x",
        "sub/.gitignore": "!keep.log\n",
        "sub/keep.log": "x",
        "sub/other.log": "x",
      }),
    ).toEqual({
      files: [".gitignore", "sub/.gitignore", "sub/data/x", "sub/keep.log"],
      skipped: {
        "a.log": "project",
        data: "project",
        "sub/other.log": "project",
      },
    });
  });

  it("puts the person's choice before every rule, the closest first", async () => {
    expect(
      await walk(
        named(".env", "node_modules/a/x", "node_modules/b/x", "d/a", "d/e/b"),
        {
          "f/.env": "always",
          "f/node_modules/a": "always",
          "f/d": "never",
          "f/d/e": "always",
        },
      ),
    ).toEqual({
      files: [".env", "d/e/b", "node_modules/a/x"],
      skipped: { d: "chosen", node_modules: "rebuildable" },
    });
  });

  it("keeps syncing what is synced already", async () => {
    expect(
      await walk(named("node_modules/a", "node_modules/b", ".env"), {}, [
        "f/node_modules/a",
        "f/.env",
      ]),
    ).toEqual({
      files: [".env", "node_modules/a"],
      skipped: { node_modules: "rebuildable" },
    });
  });
});

describe("paths", () => {
  it("accepts only plain paths from the cloud", () => {
    expect(["f/a", "f/a b/ü.txt", "f/..a"].every(isSafePath)).toBe(true);
    expect(
      ["f", "f/", "/a", "f/../a", "f/./a", "f//a", "f/a\0", "f/u\u0308"].some(
        isSafePath,
      ),
    ).toBe(false);
  });

  it("knows what each system can hold", () => {
    for (const name of [
      "a:b",
      "a?",
      "end.",
      "end ",
      "NUL",
      "com1.txt",
      "a\\b",
    ]) {
      expect(isWritablePath(`f/${name}`, "win32"), name).toBe(false);
      expect(isWritablePath(`f/${name}`, "linux"), name).toBe(true);
    }
    expect(isWritablePath("f/console.txt", "win32")).toBe(true);
    expect(isWritablePath(`f/${"长".repeat(86)}`, "darwin")).toBe(false);
  });

  it("names copies so that every system can hold them", () => {
    const time = new Date(2026, 0, 5).getTime();
    expect(copyPathFor("f/d/a.tar", "Kim's Mac", time, 1)).toBe(
      "f/d/a (Kim's Mac 2026-01-05).tar",
    );
    expect(copyPathFor("f/.env", 'a/b:"c"', time, 2)).toBe(
      "f/.env (a b c 2026-01-05 2)",
    );
    const long = copyPathFor(
      `f/${"长".repeat(84)}.md`,
      "电脑".repeat(40),
      time,
      1,
    );
    expect(isWritablePath(long, "win32")).toBe(true);
    expect(long.endsWith(" 2026-01-05).md")).toBe(true);
  });
});

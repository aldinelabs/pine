import { createHash } from "node:crypto";
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/** Smaller copies cost less than the reader's surprise at a shared one. */
const MIN_SHARED_BYTES = 100 * 1024;

const TEXT_FILE = /\.(?:[cm]?js|css|html)$/;

interface BuiltFile {
  /** Relative to the build's root, with forward slashes. */
  name: string;
  size: number;
}

function listFiles(root: string, folder = ""): BuiltFile[] {
  return readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap(
    (entry) => {
      const name = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return listFiles(root, name);
      return entry.isFile()
        ? [{ name, size: statSync(path.join(root, name)).size }]
        : [];
    },
  );
}

const hashOf = (file: string) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Points Vite's hashed assets at the identical file under `published`, and
 * removes the hashed copy. Returns the removed files.
 */
export function shareAssets(
  root: string,
  published: string,
  minBytes = MIN_SHARED_BYTES,
): string[] {
  const files = listFiles(root);
  const originals = files.filter(({ name }) =>
    name.startsWith(`${published}/`),
  );
  const texts = new Map(
    files
      .filter(
        ({ name }) => TEXT_FILE.test(name) && !name.startsWith(`${published}/`),
      )
      .map(({ name }) => [name, readFileSync(path.join(root, name), "utf8")]),
  );
  const changed = new Set<string>();
  const removed: string[] = [];
  for (const { name, size } of files) {
    if (!name.startsWith("assets/") || size < minBytes) continue;
    const candidates = originals.filter((original) => original.size === size);
    if (candidates.length === 0) continue;
    const hash = hashOf(path.join(root, name));
    const original = candidates.find(
      (candidate) => hashOf(path.join(root, candidate.name)) === hash,
    );
    if (!original) continue;

    // Vite names an asset beside the file that loads it: "x.wasm" in a chunk
    // or a stylesheet. Any other mention would break, so that copy stays.
    const base = path.posix.basename(name);
    const mention = new RegExp(escapeRegExp(base), "g");
    const reference = new RegExp(
      `(["'\`(])(?:\\./)?${escapeRegExp(base)}(?=["'\`)])`,
      "g",
    );
    const users = [...texts].filter(([, text]) => text.includes(base));
    const replaceable = users.every(
      ([user, text]) =>
        path.posix.dirname(user) === path.posix.dirname(name) &&
        text.match(mention)?.length === text.match(reference)?.length,
    );
    if (users.length === 0 || !replaceable) continue;
    const target = path.posix.relative(path.posix.dirname(name), original.name);
    for (const [user, text] of users) {
      texts.set(
        user,
        text.replace(reference, (_match, open: string) => `${open}${target}`),
      );
      changed.add(user);
    }
    texts.delete(name);
    changed.delete(name);
    rmSync(path.join(root, name));
    removed.push(name);
  }
  for (const user of changed)
    writeFileSync(path.join(root, user), texts.get(user) ?? "");
  return removed;
}

/**
 * file-viewer's fonts, WASM and workers reach the build twice: published
 * under `file-viewer/`, and again as assets of the packages that import them.
 * Both paths stay, over one file. The published folder also holds source maps
 * and an unversioned copy of the CAD runtime, for viewers older than ours.
 */
export function sharedFileViewerAssets(published = "file-viewer"): Plugin {
  let root = "";
  return {
    name: "pine:shared-file-viewer-assets",
    apply: "build",
    configResolved(config) {
      root = path.resolve(config.root, config.build.outDir);
    },
    closeBundle: {
      // After file-viewer's own closeBundle, which publishes the files.
      order: "post",
      sequential: true,
      handler() {
        const folder = path.join(root, published);
        if (!existsSync(folder)) return;
        pruneCadCompatibility(path.join(folder, "wasm/cad"));
        for (const { name } of listFiles(folder))
          if (/\.[cm]?js\.map$/.test(name)) rmSync(path.join(folder, name));
        shareAssets(root, published);
      },
    },
  };
}

/** Drops files repeated, byte for byte, in the versioned folder beside them. */
export function pruneCadCompatibility(folder: string): void {
  if (!existsSync(folder)) return;
  const entries = readdirSync(folder, { withFileTypes: true });
  const versions = entries.filter(
    (entry) => entry.isDirectory() && /^\d+\.\d+\.\d+/.test(entry.name),
  );
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const file = path.join(folder, entry.name);
    const repeated = versions.some((version) => {
      const twin = path.join(folder, version.name, entry.name);
      return existsSync(twin) && hashOf(twin) === hashOf(file);
    });
    if (repeated) rmSync(file);
  }
}

// @vitest-environment node
import { createHash, randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { constants, inflateRawSync, zstdCompressSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createDelta,
  installedPathOf,
  readTree,
  type TargetEntry,
} from "../../build/createDelta";
import { applyDelta } from "../updateDelta";

const compress = (data: Buffer, dictionary?: Buffer): Promise<Buffer> =>
  Promise.resolve(
    zstdCompressSync(data, {
      dictionary,
      params: { [constants.ZSTD_c_compressionLevel]: 3 },
    }),
  );

describe("update patches", () => {
  let folder: string;
  const at = (...parts: string[]): string => path.join(folder, ...parts);

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), "pine-delta-test-"));
  });
  afterEach(() => rmSync(folder, { force: true, recursive: true }));

  const files = (root: string) =>
    readTree(root).flatMap((entry) =>
      entry.type === "file" ? [{ file: entry.file, path: entry.path }] : [],
    );

  /** Two versions of an app, the second with a little of everything changed. */
  function writeApps(): Buffer {
    const archive = randomBytes(400_000);
    for (const version of ["old", "new"]) {
      mkdirSync(at(version, "Contents/MacOS"), { recursive: true });
      writeFileSync(at(version, "Contents/same"), "unchanged");
      writeFileSync(at(version, "Contents/MacOS/Pine"), `binary ${version}`);
      chmodSync(at(version, "Contents/MacOS/Pine"), 0o755);
      symlinkSync("MacOS/Pine", at(version, "Contents/link"));
    }
    const changed = Buffer.concat([
      archive.subarray(0, 1000),
      Buffer.from("inserted"),
      archive.subarray(1000),
    ]);
    writeFileSync(at("old/Contents/app.asar"), archive);
    writeFileSync(at("new/Contents/app.asar"), changed);
    writeFileSync(at("old/Contents/removed"), "gone");
    writeFileSync(at("new/Contents/added"), "");
    return changed;
  }

  it("builds the new app from the installed one", async () => {
    const changed = writeApps();
    await createDelta({
      base: files(at("old")),
      compress,
      from: "1.0.0",
      layout: "app",
      output: at("patch"),
      target: readTree(at("new")),
      to: "1.1.0",
    });
    expect(statSync(at("patch")).size).toBeLessThan(20_000);

    mkdirSync(at("Pine.app"));
    writeFileSync(at("Pine.app/leftover"), "from an earlier attempt");
    applyDelta({
      baseDirectory: at("old"),
      deltaPath: at("patch"),
      output: at("Pine.app"),
    });
    expect(readFileSync(at("Pine.app/Contents/app.asar"))).toEqual(changed);
    expect(statSync(at("Pine.app/Contents/MacOS/Pine")).mode & 0o777).toBe(
      0o755,
    );
    expect(readlinkSync(at("Pine.app/Contents/link"))).toBe("MacOS/Pine");
    expect(files(at("Pine.app")).map((entry) => entry.path)).toEqual(
      files(at("new")).map((entry) => entry.path),
    );
  });

  it("refuses an installed app that was changed, and leaves nothing behind", async () => {
    writeApps();
    await createDelta({
      base: files(at("old")),
      compress,
      from: "1.0.0",
      layout: "app",
      output: at("patch"),
      target: readTree(at("new")),
      to: "1.1.0",
    });
    const apply = () =>
      applyDelta({
        baseDirectory: at("old"),
        deltaPath: at("patch"),
        output: at("Pine.app"),
      });
    writeFileSync(at("old/Contents/same"), "unchanged?");
    expect(apply).toThrow("does not fit");
    expect(existsSync(at("Pine.app"))).toBe(false);

    rmSync(at("old/Contents/same"));
    expect(apply).toThrow();
    writeFileSync(at("old/Contents/same"), "unchanged");
    truncateSync(at("old/Contents/app.asar"), 1000);
    expect(apply).toThrow();
    expect(existsSync(at("Pine.app"))).toBe(false);

    truncateSync(at("patch"), statSync(at("patch")).size - 100);
    expect(apply).toThrow();
  });

  it("never writes outside its output", async () => {
    writeFileSync(at("payload"), "x");
    for (const entry of [
      { path: "../escape", type: "file" },
      { path: "/escape", type: "file" },
      { path: "C:/escape", type: "file" },
      { path: "a/../../escape", type: "file" },
      { path: "link", target: "../outside", type: "link" },
      { path: "link", target: "/etc", type: "link" },
    ]) {
      await createDelta({
        base: [],
        compress,
        from: "1.0.0",
        layout: "app",
        output: at("patch"),
        target: [
          {
            basePath: "",
            file: at("payload"),
            mode: 0o644,
            ...entry,
          } as TargetEntry,
        ],
        to: "1.1.0",
      });
      expect(() =>
        applyDelta({
          baseDirectory: folder,
          deltaPath: at("patch"),
          output: at("output"),
        }),
      ).toThrow("Unsupported update patch");
    }
  });

  it("knows where Squirrel installs a package entry", () => {
    expect(installedPathOf("lib/net45/resources/%40scope/a%20b.js")).toBe(
      "resources/@scope/a b.js",
    );
    expect(installedPathOf("Pine.nuspec")).toBeUndefined();
    expect(installedPathOf("lib/net45/Pine_ExecutionStub.exe")).toBeUndefined();
  });

  it("builds a Windows package with the released entries", async () => {
    mkdirSync(at("installed/resources"), { recursive: true });
    const archive = randomBytes(100_000);
    writeFileSync(at("installed/resources/@app.asar"), archive);
    writeFileSync(at("installed/same.dll"), "same");
    const changed = Buffer.concat([Buffer.from("new"), archive]);
    writeFileSync(at("app"), changed);
    writeFileSync(at("same"), "same");
    writeFileSync(at("nuspec"), "<version>1.1.0</version>");
    const target = [
      ["Pine.nuspec", "nuspec"],
      ["lib/net45/resources/%40app.asar", "app"],
      ["lib/net45/same.dll", "same"],
    ].map(([name, file]) => ({
      basePath: installedPathOf(name) ?? "",
      file: at(file),
      mode: 0o644,
      path: name,
      type: "file" as const,
    }));
    await createDelta({
      base: files(at("installed")),
      compress,
      from: "1.0.0",
      layout: "nupkg",
      output: at("patch"),
      target,
      to: "1.1.0",
    });
    expect(statSync(at("patch")).size).toBeLessThan(10_000);
    const output = at("feed/Pine-1.1.0-full.nupkg");
    applyDelta({
      baseDirectory: at("installed"),
      deltaPath: at("patch"),
      output,
    });

    // Read it back through the central directory, as a ZIP reader does.
    const zip = readFileSync(output);
    const end = zip.byteLength - 22;
    expect(zip.readUInt32LE(end)).toBe(0x06054b50);
    let record = zip.readUInt32LE(end + 16);
    for (const { file, path: name } of target) {
      expect(zip.readUInt32LE(record)).toBe(0x02014b50);
      const compressed = zip.readUInt32LE(record + 20);
      const nameLength = zip.readUInt16LE(record + 28);
      expect(zip.toString("utf8", record + 46, record + 46 + nameLength)).toBe(
        name,
      );
      const start = zip.readUInt32LE(record + 42) + 30 + nameLength;
      const data = inflateRawSync(zip.subarray(start, start + compressed));
      const digest = (value: Buffer) =>
        createHash("sha256").update(value).digest("hex");
      expect(digest(data)).toBe(digest(readFileSync(file)));
      expect(zip.readUInt32LE(record + 24)).toBe(data.byteLength);
      record += 46 + nameLength;
    }
    expect(record).toBe(end);
  });
});

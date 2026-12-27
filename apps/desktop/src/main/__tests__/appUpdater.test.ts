import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppUpdater,
  type AppUpdaterOptions,
  compareVersions,
  parseUpdateManifest,
  parseWindowsRelease,
  releasesForUpdate,
  resolveCurrentAppPath,
  resolveWindowsFeedUrl,
} from "../appUpdater";

const manifestUrl = "https://downloads.example.com/pine/latest/update.json";
const manifest = {
  schemaVersion: 1,
  version: "1.2.0",
  internalVersion: "abc1234",
  publishedAt: "2026-09-10T12:00:00.000Z",
  changelog: "### Added\n\n- Updates.",
  assets: {
    "darwin-arm64": {
      url: "https://downloads.example.com/pine/releases/v1.2.0/Pine-arm64.dmg",
      sha256: "a".repeat(64),
      size: 100,
    },
    "win32-x64": {
      url: "https://downloads.example.com/pine/releases/v1.2.0/Pine-x64.exe",
      sha256: "b".repeat(64),
      size: 120,
    },
  },
};

describe("app updater", () => {
  it("compares stable and prerelease semantic versions", () => {
    expect(compareVersions("1.2.0", "1.1.9")).toBeGreaterThan(0);
    expect(compareVersions("1.2.0", "1.2.0-rc.1")).toBeGreaterThan(0);
    expect(compareVersions("1.2.0-rc.2", "1.2.0-rc.10")).toBeLessThan(0);
    expect(compareVersions("1.2.0+build.2", "1.2.0+build.1")).toBe(0);
  });

  it("resolves only an application bundle executable", () => {
    expect(
      resolveCurrentAppPath("/Applications/Pine.app/Contents/MacOS/Pine"),
    ).toBe("/Applications/Pine.app");
    expect(resolveCurrentAppPath("/usr/local/bin/pine")).toBeNull();
  });

  it("resolves an architecture-specific Windows Squirrel feed", () => {
    expect(resolveWindowsFeedUrl(manifestUrl, "x64")).toBe(
      "https://downloads.example.com/pine/latest/win32-x64/",
    );
  });

  it("accepts assets under the configured R2 prefix", () => {
    expect(parseUpdateManifest(manifest, manifestUrl).version).toBe("1.2.0");
    expect(() =>
      parseUpdateManifest(
        {
          ...manifest,
          assets: {
            "darwin-arm64": {
              ...manifest.assets["darwin-arm64"],
              url: "https://example.org/Pine.dmg",
            },
          },
        },
        manifestUrl,
      ),
    ).toThrow("configured R2 prefix");
  });

  it("downloads from its own address when the manifest names an older one", () => {
    const named = "https://old.example.org/pine/releases/v1.2.0";
    const parsed = parseUpdateManifest(
      {
        ...manifest,
        assets: {
          "darwin-arm64": {
            ...manifest.assets["darwin-arm64"],
            url: `${named}/Pine-arm64.dmg`,
          },
        },
        deltas: {
          "darwin-arm64": [
            {
              from: "1.1.0",
              installedSize: 200,
              sha256: "c".repeat(64),
              size: 10,
              url: `${named}/from-1.1.0.pdelta`,
            },
          ],
        },
      },
      manifestUrl,
    );
    const own = "https://downloads.example.com/pine/releases/v1.2.0";
    expect(parsed.assets["darwin-arm64"]?.url).toBe(`${own}/Pine-arm64.dmg`);
    expect(parsed.deltas?.["darwin-arm64"]?.[0]?.url).toBe(
      `${own}/from-1.1.0.pdelta`,
    );
  });

  it("keeps per-language notes and ignores unusable ones", () => {
    expect(parseUpdateManifest(manifest, manifestUrl).changelogs).toBe(
      undefined,
    );
    expect(
      parseUpdateManifest(
        {
          ...manifest,
          changelogs: {
            "zh-CN": "- 更新。",
            "en-US": " ",
            "fr-FR": "- Mise à jour.",
          },
        },
        manifestUrl,
      ).changelogs,
    ).toEqual({ "zh-CN": "- 更新。" });
  });

  it("reports a newer compatible release", async () => {
    const updater = new AppUpdater({
      applyDelta: vi.fn(),
      arch: "arm64",
      currentExecutable: "/Applications/Pine.app/Contents/MacOS/Pine",
      currentVersion: "1.1.0",
      onProgress: vi.fn(),
      fetch: vi.fn().mockResolvedValue(
        new Response(JSON.stringify(manifest), {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      ),
      manifestUrl,
      platform: "darwin",
      quit: vi.fn(),
      workDirectory: "/nonexistent",
    });

    await expect(updater.check()).resolves.toEqual({
      status: "available",
      update: {
        changelog: manifest.changelog,
        internalVersion: "abc1234",
        publishedAt: manifest.publishedAt,
        version: "1.2.0",
      },
    });
  });

  it("does not fetch an unchanged feed again", async () => {
    const changed = { ...manifest, version: "1.3.0" };
    const fetchFeed = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(manifest, { headers: { etag: '"a"' } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 304 }))
      .mockResolvedValueOnce(
        Response.json(changed, { headers: { etag: '"b"' } }),
      );
    const updater = new AppUpdater({
      applyDelta: vi.fn(),
      arch: "arm64",
      currentExecutable: "/Applications/Pine.app/Contents/MacOS/Pine",
      currentVersion: "1.1.0",
      fetch: fetchFeed,
      manifestUrl,
      onProgress: vi.fn(),
      platform: "darwin",
      quit: vi.fn(),
      workDirectory: "/nonexistent",
    });
    const versions = [];
    for (let check = 0; check < 3; check += 1) {
      const result = await updater.check();
      versions.push(result.status === "available" && result.update.version);
    }
    expect(versions).toEqual(["1.2.0", "1.2.0", "1.3.0"]);
    const sent = fetchFeed.mock.calls.map(([, init]) =>
      new Headers(init?.headers).get("if-none-match"),
    );
    expect(sent).toEqual([null, '"a"', '"a"']);
  });

  it("tells the released version only where Pine can install it", async () => {
    const released = (
      options: Partial<ConstructorParameters<typeof AppUpdater>[0]>,
    ) =>
      new AppUpdater({
        applyDelta: vi.fn(),
        arch: "arm64",
        currentExecutable: "/Applications/Pine.app/Contents/MacOS/Pine",
        currentVersion: "1.2.0",
        onProgress: vi.fn(),
        fetch: vi.fn().mockResolvedValue(Response.json(manifest)),
        manifestUrl,
        platform: "darwin",
        quit: vi.fn(),
        workDirectory: "/nonexistent",
        ...options,
      }).releasedVersion();

    await expect(released({})).resolves.toBe("1.2.0");
    await expect(released({ platform: "linux" })).resolves.toBeUndefined();
    await expect(released({ manifestUrl: null })).resolves.toBeUndefined();
  });

  it("reads the newest full package of a Squirrel feed", () => {
    const sha1 = "A".repeat(40);
    expect(
      parseWindowsRelease(
        `\uFEFF${sha1} Pine-1.1.0-full.nupkg 10\r\n${sha1} Pine-1.2.0-delta.nupkg 3\r\n${sha1} Pine-1.2.0-full.nupkg 12\r\n`,
      ),
    ).toEqual({
      line: `${sha1} Pine-1.2.0-full.nupkg 12`,
      name: "Pine-1.2.0-full.nupkg",
      sha1: "a".repeat(40),
      size: 12,
    });
    expect(
      parseWindowsRelease(`${sha1} ../Pine-1.2.0-full.nupkg 12`),
    ).toBeUndefined();
    expect(parseWindowsRelease("")).toBeUndefined();
  });

  it("downloads Windows updates with progress and installs them through Squirrel", async () => {
    const tempDirectory = await mkdtemp(path.join(tmpdir(), "pine-updater-"));
    const packageBytes = Buffer.from("a package");
    const packageName = "Pine-1.2.0-full.nupkg";
    const sha1 = createHash("sha1").update(packageBytes).digest("hex");
    const listeners = new Map<string, (...args: unknown[]) => void>();
    const rawWindowsUpdater = {
      checkForUpdates: vi.fn(),
      on: vi.fn((event: string, listener: (...args: unknown[]) => void) => {
        listeners.set(event, listener);
        return rawWindowsUpdater;
      }),
      once: vi.fn((event: string, listener: (...args: unknown[]) => void) => {
        listeners.set(event, listener);
        return rawWindowsUpdater;
      }),
      quitAndInstall: vi.fn(),
      removeListener: vi.fn(
        (event: string, listener: (...args: unknown[]) => void) => {
          if (listeners.get(event) === listener) listeners.delete(event);
          return rawWindowsUpdater;
        },
      ),
      setFeedURL: vi.fn(),
    };
    const windowsUpdater = rawWindowsUpdater as unknown as NonNullable<
      AppUpdaterOptions["windowsUpdater"]
    >;
    const onProgress = vi.fn();
    const fetchManifest = vi.fn().mockImplementation((input: string | URL) => {
      const url = String(input);
      const body = url.endsWith("/RELEASES")
        ? `\uFEFF${sha1} ${packageName} ${packageBytes.length}`
        : url.endsWith(packageName)
          ? new ReadableStream({
              start(controller) {
                controller.enqueue(packageBytes.subarray(0, 3));
                controller.enqueue(packageBytes.subarray(3));
                controller.close();
              },
            })
          : JSON.stringify(manifest);
      return Promise.resolve(new Response(body, { status: 200 }));
    });
    const updater = new AppUpdater({
      applyDelta: vi.fn(),
      arch: "x64",
      currentExecutable: "C:\\Users\\pine\\AppData\\Local\\Pine\\Pine.exe",
      currentVersion: "1.1.0",
      onProgress,
      fetch: fetchManifest,
      manifestUrl,
      platform: "win32",
      quit: vi.fn(),
      windowsUpdater,
      workDirectory: tempDirectory,
    });

    await expect(updater.check()).resolves.toMatchObject({
      status: "available",
    });
    const download = updater.download();
    await vi.waitFor(() =>
      expect(rawWindowsUpdater.checkForUpdates).toHaveBeenCalledOnce(),
    );
    const folder = path.join(tempDirectory, "pine-update-1.2.0");
    expect(rawWindowsUpdater.setFeedURL).toHaveBeenCalledWith({ url: folder });
    expect(await readFile(path.join(folder, "RELEASES"), "utf8")).toBe(
      `${sha1} ${packageName} ${packageBytes.length}`,
    );
    expect(await readFile(path.join(folder, packageName))).toEqual(
      packageBytes,
    );
    expect(
      onProgress.mock.calls.map(([event]) => Math.round(event.percent)),
    ).toEqual([33, 100]);

    // A folder Squirrel cannot use falls back to its own download.
    listeners.get("error")?.(new Error("no"));
    await vi.waitFor(() =>
      expect(rawWindowsUpdater.checkForUpdates).toHaveBeenCalledTimes(2),
    );
    expect(rawWindowsUpdater.setFeedURL).toHaveBeenLastCalledWith({
      url: "https://downloads.example.com/pine/latest/win32-x64/",
    });
    listeners.get("update-downloaded")?.();
    await expect(download).resolves.toEqual({ ready: true });
    expect(await readdir(tempDirectory)).toEqual([]);
    await rm(tempDirectory, { recursive: true });

    expect(updater.install()).toEqual({ started: true });
    expect(rawWindowsUpdater.quitAndInstall).toHaveBeenCalledOnce();

    // Rechecking the same release retains its ready installer.
    await updater.check();
    expect(updater.install()).toEqual({ started: true });
    fetchManifest.mockResolvedValueOnce(
      new Response(JSON.stringify({ ...manifest, version: "1.3.0" }), {
        status: 200,
      }),
    );
    await updater.check();
    expect(() => updater.install()).toThrow(
      "No downloaded Windows update is ready",
    );
  });

  describe("with a patch", () => {
    const patch = Buffer.from("a patch");
    const image = Buffer.from("a whole disk image");
    const digest = (data: Buffer) =>
      createHash("sha256").update(data).digest("hex");
    const root = "https://downloads.example.com/pine/releases/v1.2.0/";
    const patched = {
      ...manifest,
      assets: {
        "darwin-arm64": {
          url: `${root}Pine-arm64.dmg`,
          sha256: digest(image),
          size: image.byteLength,
        },
      },
      deltas: {
        "darwin-arm64": [
          { from: "1.0.0" },
          {
            from: "1.1.0",
            installedSize: 10,
            sha256: digest(patch),
            size: patch.byteLength,
            url: `${root}Pine-1.1.0-to-1.2.0-darwin-arm64.pdelta`,
          },
        ],
      },
    };
    let workDirectory: string;
    let requests: string[];

    beforeEach(async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      workDirectory = await mkdtemp(path.join(tmpdir(), "pine-updater-"));
      requests = [];
    });
    afterEach(async () => {
      vi.restoreAllMocks();
      await rm(workDirectory, { recursive: true });
    });

    async function download(options: Partial<AppUpdaterOptions> = {}) {
      const updater = new AppUpdater({
        applyDelta: ({ output }) => mkdir(output).then(() => undefined),
        arch: "arm64",
        currentExecutable: "/Applications/Pine.app/Contents/MacOS/Pine",
        currentVersion: "1.1.0",
        onProgress: vi.fn(),
        fetch: (input) => {
          const url = input instanceof URL ? input.href : (input as string);
          if (url.includes("update.json"))
            return Promise.resolve(Response.json(patched));
          requests.push(path.posix.extname(url));
          return Promise.resolve(
            new Response(
              new Uint8Array(url.endsWith(".pdelta") ? patch : image),
            ),
          );
        },
        manifestUrl,
        platform: "darwin",
        quit: vi.fn(),
        verifyApp: () => Promise.resolve(),
        workDirectory,
        ...options,
      });
      await updater.check();
      await expect(updater.download()).resolves.toEqual({ ready: true });
      return updater;
    }

    it("downloads only the patch, and clears what older updates left", async () => {
      await writeFile(path.join(workDirectory, "pine-1.1.5-old.dmg.part"), "");
      await download();
      expect(requests).toEqual([".pdelta"]);
      expect((await readdir(workDirectory)).sort()).toEqual([
        `pine-1.2.0-${digest(patch).slice(0, 12)}.pdelta`,
        "pine-1.2.0.app",
      ]);
    });

    it.each<[string, Partial<AppUpdaterOptions>]>([
      [
        "does not fit",
        { applyDelta: () => Promise.reject(new Error("does not fit")) },
      ],
      [
        "builds an unsigned app",
        { verifyApp: () => Promise.reject(new Error("not signed")) },
      ],
    ])("downloads everything when the patch %s", async (_reason, failure) => {
      await download(failure);
      expect(requests).toEqual([".pdelta", ".dmg"]);
      expect(await readdir(workDirectory)).not.toContain("pine-1.2.0.app");
      // Trying again takes what is there already.
      await download(failure);
      expect(requests).toHaveLength(2);
    });

    it("downloads everything from a version without a patch", async () => {
      await download({ currentVersion: "1.0.0" });
      expect(requests).toEqual([".dmg"]);
    });

    it("installs nothing on quitting from outside its folder", async () => {
      const updater = await download({
        currentExecutable: "/Volumes/Pine/Pine.app/Contents/MacOS/Pine",
      });
      expect(updater.installAfterQuit()).toBe(false);
      expect(
        (await readdir(workDirectory)).filter((name) => name.endsWith(".sh")),
      ).toEqual([]);
    });
  });

  it("installs nothing on quitting before an update is downloaded", () => {
    const updater = new AppUpdater({
      applyDelta: vi.fn(),
      arch: "arm64",
      currentExecutable: "/Applications/Pine.app/Contents/MacOS/Pine",
      currentVersion: "1.1.0",
      onProgress: vi.fn(),
      manifestUrl,
      platform: "darwin",
      quit: vi.fn(),
      workDirectory: tmpdir(),
    });
    expect(updater.installAfterQuit()).toBe(false);
  });

  it("keeps usable history entries and drops the rest", () => {
    expect(parseUpdateManifest(manifest, manifestUrl).history).toBeUndefined();
    expect(
      parseUpdateManifest(
        {
          ...manifest,
          history: [
            {
              changelogs: { "en-US": "- Two." },
              date: "2026-09-10",
              version: "1.2.0",
            },
            { changelogs: { "en-US": "- Bad." }, version: "one" },
            { changelogs: {}, version: "1.1.5" },
            {
              changelogs: { "zh-CN": "- 一。" },
              date: "soon",
              version: "1.1.0",
            },
            "junk",
          ],
        },
        manifestUrl,
      ).history,
    ).toEqual([
      {
        changelogs: { "en-US": "- Two." },
        date: "2026-09-10",
        version: "1.2.0",
      },
      { changelogs: { "zh-CN": "- 一。" }, version: "1.1.0" },
    ]);
  });

  it("adds the manifest's own notes when its version is not in the history", () => {
    expect(
      releasesForUpdate(
        {
          changelogs: { "en-US": "- Three." },
          history: [{ changelogs: { "en-US": "- Two." }, version: "1.2.0" }],
          version: "1.3.0",
        },
        "1.1.0",
      ),
    ).toEqual([
      { changelogs: { "en-US": "- Three." }, version: "1.3.0" },
      { changelogs: { "en-US": "- Two." }, version: "1.2.0" },
    ]);
    expect(
      releasesForUpdate(
        { changelogs: { "en-US": "- Two." }, version: "1.2.0" },
        "1.1.0",
      ),
    ).toBeUndefined();
  });

  it("reports the notes of every skipped version", async () => {
    const withHistory = {
      ...manifest,
      changelogs: { "en-US": "- Two." },
      history: [
        { changelogs: { "en-US": "- Two." }, version: "1.2.0" },
        { changelogs: { "en-US": "- One ten." }, version: "1.1.10" },
        { changelogs: { "en-US": "- One nine." }, version: "1.1.9" },
        { changelogs: { "en-US": "- One." }, version: "1.1.0" },
      ],
    };
    const updater = new AppUpdater({
      applyDelta: vi.fn(),
      arch: "arm64",
      currentExecutable: "/Applications/Pine.app/Contents/MacOS/Pine",
      currentVersion: "1.1.9",
      onProgress: vi.fn(),
      fetch: vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify(withHistory), { status: 200 }),
        ),
      manifestUrl,
      platform: "darwin",
      quit: vi.fn(),
      workDirectory: "/nonexistent",
    });

    const result = await updater.check();
    expect(result.status).toBe("available");
    expect(
      result.status === "available"
        ? result.update.releases?.map((release) => release.version)
        : undefined,
    ).toEqual(["1.2.0", "1.1.10"]);
  });
});

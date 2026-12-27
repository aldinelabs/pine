// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PINE_POWERSHELL,
  pinePowerShellExecutable,
} from "../../agent/pinePowerShell";
import {
  ensurePinePowerShell,
  startPinePowerShell,
  type PinePowerShellOptions,
} from "../pinePowerShellDownload";

const content = Buffer.from("a portable PowerShell");
const archive = {
  ...PINE_POWERSHELL,
  sha256: createHash("sha256").update(content).digest("hex"),
  size: content.byteLength,
  mirrorUrl: "https://mirror.example.com/p.zip",
  url: "https://downloads.example.com/p.zip",
};
const { fileName, version } = PINE_POWERSHELL;

let directory: string;
beforeEach(async () => {
  directory = path.join(
    await mkdtemp(path.join(os.tmpdir(), "pine-powershell-")),
    "powershell",
  );
});
afterEach(async () => {
  await rm(path.dirname(directory), { force: true, recursive: true });
});

function options(overrides: Partial<PinePowerShellOptions> = {}) {
  return {
    directory,
    findRelease: () => Promise.resolve(archive),
    fetch: vi.fn(() => Promise.resolve(new Response(content))),
    hasPowerShell7: () => Promise.resolve(false),
    platform: "win32",
    readVersion: () => Promise.resolve(version),
    retryDelaysMs: [],
    unpack: async (from, folder) =>
      writeFile(path.join(folder, "pwsh.exe"), await readFile(from)),
    ...overrides,
  } satisfies PinePowerShellOptions;
}

describe("Pine's PowerShell 7 download", () => {
  it("downloads, checks and unpacks it, leaving nothing else", async () => {
    expect(await ensurePinePowerShell(options())).toBe("downloaded");
    expect(
      await readFile(pinePowerShellExecutable(directory, version)),
    ).toEqual(content);
    expect(await readdir(directory)).toEqual([version]);
  });

  it.each([
    [
      "an installed PowerShell 7",
      { hasPowerShell7: () => Promise.resolve(true) },
    ],
    ["another system", { platform: "darwin" as const }],
  ])("downloads nothing with %s", async (_name, overrides) => {
    const given = options(overrides);
    expect(await ensurePinePowerShell(given)).toBe("not-needed");
    expect(given.fetch).not.toHaveBeenCalled();
  });

  it("follows newer versions and removes older ones at the next start", async () => {
    await ensurePinePowerShell(options());
    const newer = { ...archive, version: "7.8.0", fileName: "p-7.8.0.zip" };
    const findRelease = vi.fn(() => Promise.resolve(newer));
    const readVersion = () => Promise.resolve("7.8.0");
    // Open sessions may still run the older one.
    expect(
      await ensurePinePowerShell(options({ findRelease, readVersion })),
    ).toBe("downloaded");
    expect(findRelease).toHaveBeenCalledWith(version);
    expect(await readdir(directory)).toEqual([version, "7.8.0"]);

    const latest = options({ findRelease: () => Promise.resolve(undefined) });
    expect(await ensurePinePowerShell(latest)).toBe("present");
    expect(latest.fetch).not.toHaveBeenCalled();
    expect(await readdir(directory)).toEqual(["7.8.0"]);
  });

  it("keeps the older version and what has arrived when an update fails", async () => {
    await ensurePinePowerShell(options());
    const newer = { ...archive, version: "7.8.0", fileName: "p-7.8.0.zip" };
    const stopped = options({
      fetch: vi.fn(() => Promise.resolve(new Response(content.subarray(0, 5)))),
      findRelease: () => Promise.resolve(newer),
    });
    const kept = [version, "p-7.8.0.zip.part"];
    await writeFile(path.join(directory, "p-7.7.0.zip.part"), "old");
    await expect(ensurePinePowerShell(stopped)).rejects.toThrow();
    expect(await readdir(directory)).toEqual(kept);
  });

  it("asks only Microsoft unless the mirror is preferred", async () => {
    const given = options();
    await ensurePinePowerShell(given);
    expect(vi.mocked(given.fetch).mock.calls.map(([url]) => url)).toEqual([
      archive.url,
    ]);
  });

  it.each([
    ["has it", () => new Response(content), false],
    ["no longer has it", () => new Response(null, { status: 404 }), true],
    ["has another file", () => new Response("x".repeat(archive.size)), true],
    [
      "cannot be reached",
      () => {
        throw new Error("offline");
      },
      true,
    ],
    ["stops halfway", () => new Response(content.subarray(0, 5)), true],
  ])("when the mirror %s", async (_name, answer, asksMicrosoft) => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetch = vi.fn((url: unknown, init?: RequestInit) => {
      if (url === archive.mirrorUrl)
        return new Promise<Response>((resolve) => resolve(answer()));
      const range = new Headers(init?.headers).get("range");
      const from = Number(/^bytes=(\d+)-$/.exec(range ?? "")?.[1] ?? 0);
      return Promise.resolve(
        new Response(content.subarray(from), {
          status: from ? 206 : 200,
          headers: from
            ? {
                "content-range": `bytes ${from}-${archive.size - 1}/${archive.size}`,
              }
            : {},
        }),
      );
    });
    expect(
      await ensurePinePowerShell(options({ fetch, preferMirror: true })),
    ).toBe("downloaded");
    expect(fetch.mock.calls[0][0]).toBe(archive.mirrorUrl);
    expect(fetch.mock.calls.some(([url]) => url === archive.url)).toBe(
      asksMicrosoft,
    );
    expect(
      await readFile(pinePowerShellExecutable(directory, version)),
    ).toEqual(content);
  });

  it("fails only when both addresses do", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetch = vi.fn(() =>
      Promise.resolve(new Response(null, { status: 404 })),
    );
    await expect(
      ensurePinePowerShell(options({ fetch, preferMirror: true })),
    ).rejects.toThrow("404");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not unpack a file with the wrong checksum", async () => {
    const unpack = vi.fn();
    const wrong = { ...archive, sha256: "0".repeat(64) };
    await expect(
      ensurePinePowerShell(
        options({ findRelease: () => Promise.resolve(wrong), unpack }),
      ),
    ).rejects.toThrow("integrity");
    expect(unpack).not.toHaveBeenCalled();
    expect(await readdir(directory)).toEqual([]);
  });

  it("does not offer one that cannot run", async () => {
    const readVersion = () => Promise.reject(new Error("blocked"));
    await expect(
      ensurePinePowerShell(options({ readVersion })),
    ).rejects.toThrow("blocked");
    expect(await readdir(directory)).toEqual([fileName]);
    // The next start unpacks the file that is already here.
    const next = options();
    expect(await ensurePinePowerShell(next)).toBe("downloaded");
    expect(next.fetch).not.toHaveBeenCalled();
  });

  it("tries again after a lost connection, but not after other failures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const lost = options({
      fetch: vi
        .fn<typeof fetch>()
        .mockRejectedValueOnce(new Error("offline"))
        .mockImplementation(() => Promise.resolve(new Response(content))),
    });
    startPinePowerShell(lost, 1);
    await vi.waitFor(async () =>
      expect(await readdir(directory)).toEqual([version]),
    );
    expect(lost.fetch).toHaveBeenCalledTimes(2);

    await rm(directory, { recursive: true });
    const missing = options({
      fetch: vi.fn(() => Promise.resolve(new Response(null, { status: 404 }))),
    });
    const timer = vi.spyOn(globalThis, "setTimeout");
    await expect(ensurePinePowerShell(missing)).rejects.toThrow("404");
    timer.mockClear();
    startPinePowerShell(missing, 12_345);
    await vi.waitFor(() => expect(console.error).toHaveBeenCalledTimes(2));
    expect(timer.mock.calls.map(([, delay]) => delay)).not.toContain(12_345);
  });
});

import { describe, expect, it, vi } from "vitest";
import { addDeltas, deltaBases, mapUntil, retry } from "../deltas";

describe("patch bases", () => {
  it("takes the newest releases before the new version", () => {
    const release = (tag_name: string, draft = false) => ({ draft, tag_name });
    expect(
      deltaBases(
        [
          release("v0.9.0"),
          release("v0.10.0"),
          release("v0.11.0"),
          release("v0.10.0-rc.1"),
          release("v0.10.1", true),
          release("nightly"),
        ],
        "0.11.0",
        2,
      ),
    ).toEqual([
      { tag: "v0.10.0", version: "0.10.0" },
      { tag: "v0.10.0-rc.1", version: "0.10.0-rc.1" },
    ]);
  });
});

describe("making patches side by side", () => {
  it("keeps the order of the items and the limit", async () => {
    let running = 0;
    let most = 0;
    const results = await mapUntil(
      [30, 5, 20, 1, 10],
      3,
      async (delay) => {
        most = Math.max(most, ++running);
        await new Promise((resolve) => setTimeout(resolve, delay));
        running -= 1;
        return delay;
      },
      () => false,
    );
    expect(results).toEqual([30, 5, 20, 1, 10]);
    expect(most).toBe(3);
  });

  it("ends at the first end, even when later items are done before it", async () => {
    const started: number[] = [];
    const results = await mapUntil(
      [0, 1, 2, 3, 4, 5],
      3,
      async (item) => {
        started.push(item);
        await new Promise((resolve) =>
          setTimeout(resolve, item === 1 ? 10 : 30),
        );
        return item;
      },
      (item) => item === 1 || item === 2,
    );
    expect(results).toEqual([0]);
    expect(started).toEqual([0, 1, 2]);
  });
});

describe("retrying a download", () => {
  it("tries again until it works", async () => {
    const run = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("timed out"))
      .mockRejectedValueOnce(new Error("timed out"))
      .mockResolvedValue("done");
    const beforePause = vi.fn(async () => {});
    await expect(retry(run, [10, 20, 40], beforePause)).resolves.toBe("done");
    expect(beforePause.mock.calls).toEqual([
      [new Error("timed out"), 10],
      [new Error("timed out"), 20],
    ]);
  });

  it("gives up with the last error", async () => {
    const run = vi.fn(() => Promise.reject(new Error("timed out")));
    await expect(retry(run, [1, 1], async () => {})).rejects.toThrow(
      "timed out",
    );
    expect(run).toHaveBeenCalledTimes(3);
  });
});

describe("adding patches to a published manifest", () => {
  it("adds only what is missing, beside the installer", () => {
    const base = "https://dl.example.com/pine/releases/v0.60.0/";
    const kept = { from: "0.51.3", sha256: "old", url: `${base}old.pdelta` };
    const other = [{ from: "0.52.1" }];
    const manifest = {
      assets: { "darwin-arm64": { url: `${base}Pine-0.60.0.dmg` } },
      deltas: { "darwin-arm64": [kept], "darwin-x64": other },
    };
    const created = [
      { file: "a.pdelta", from: "0.52.1", sha256: "a" },
      { file: "b.pdelta", from: "0.51.3", sha256: "new" },
      { file: "c.pdelta", from: "0.50.1", sha256: "c" },
    ];
    expect(addDeltas(manifest, "darwin-arm64", created)).toEqual([
      "0.52.1",
      "0.50.1",
    ]);
    expect(manifest.deltas).toEqual({
      "darwin-arm64": [
        { from: "0.52.1", sha256: "a", url: `${base}a.pdelta` },
        kept,
        { from: "0.50.1", sha256: "c", url: `${base}c.pdelta` },
      ],
      "darwin-x64": other,
    });
  });
});

// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { withFileLock } from "../fileLock";

// Every step takes a different time, as between separate processes, so that
// the steps of several fall in many orders.
vi.mock("node:fs/promises", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  const late =
    <A extends unknown[], R>(step: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 5));
      return step(...args);
    };
  return {
    ...original,
    link: late(original.link),
    readFile: late(original.readFile),
    rename: late(original.rename),
    stat: late(original.stat),
    unlink: late(original.unlink),
    writeFile: late(original.writeFile),
  };
});

let directory: string;
let file: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "pine-file-lock-"));
  file = path.join(directory, "it.lock");
});
afterEach(() => rm(directory, { recursive: true, force: true }));

it("lets one at a time in and leaves nothing behind", async () => {
  let running = 0;
  let most = 0;
  await Promise.all(
    Array.from({ length: 6 }, () =>
      withFileLock(file, 10_000, async () => {
        most = Math.max(most, (running += 1));
        await new Promise((resolve) => setTimeout(resolve, 10));
        running -= 1;
      }),
    ),
  );
  expect(most).toBe(1);
  await expect(
    withFileLock(file, 1_000, () => Promise.reject(new Error("work failed"))),
  ).rejects.toThrow("work failed");
  expect(await readdir(directory)).toEqual([]);
});

it("takes over from a process that ended, one at a time", async () => {
  const ended = spawnSync(process.execPath, ["-e", ""]).pid;
  // Two get in only when their steps fall in a certain order, which one lock
  // would rarely show.
  const most = await Promise.all(
    Array.from({ length: 100 }, async (_, index) => {
      const lock = `${file}.${index}`;
      await writeFile(lock, `${ended} left`);
      let running = 0;
      let highest = 0;
      await Promise.all(
        Array.from({ length: 4 }, () =>
          withFileLock(lock, 10_000, async () => {
            highest = Math.max(highest, (running += 1));
            await new Promise((resolve) => setTimeout(resolve, 10));
            running -= 1;
          }),
        ),
      );
      return highest;
    }),
  );
  expect(Math.max(...most)).toBe(1);
  expect(await readdir(directory)).toEqual([]);
});

it("takes over when a process ended while taking over", async () => {
  const ended = spawnSync(process.execPath, ["-e", ""]).pid;
  await writeFile(file, `${ended} left`);
  await writeFile(`${file}.takeover`, `${ended} left`);
  await expect(
    withFileLock(file, 1_000, () => Promise.resolve("ran")),
  ).resolves.toBe("ran");
  expect(await readdir(directory)).toEqual([]);
});

it("does nothing while a running process keeps it", async () => {
  await writeFile(file, `${process.pid} other`);
  const work = vi.fn();
  await expect(withFileLock(file, 150, work)).rejects.toThrow("kept the lock");
  expect(work).not.toHaveBeenCalled();
  expect(await readdir(directory)).toEqual(["it.lock"]);
});

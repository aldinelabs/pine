import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pathOnDevice, ProjectRunner } from "../projectRunner";
import { FakeProjectSync } from "./fakes";

let root: string;
let sync: FakeProjectSync;
let isBusy: boolean;
let touch: () => void;
let clock: number;
let runner: ProjectRunner;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-sync-"));
  sync = new FakeProjectSync();
  isBusy = false;
  clock = 1_000_000;
  runner = new ProjectRunner({
    projectId: "p",
    workspaceId: "w",
    folders: [{ id: "f", path: root }],
    sync,
    isBusy: () => isBusy,
    watch: (_paths, onChange) => {
      touch = onChange;
      return () => undefined;
    },
    onStatus: vi.fn(),
    onRound: vi.fn(),
    now: () => clock,
  });
});
afterEach(async () => {
  await runner.close();
  await rm(root, { recursive: true, force: true });
});

describe("ProjectRunner", () => {
  it("waits while the agent is writing, but not forever", async () => {
    isBusy = true;
    touch();
    await runner.runNow();
    expect(sync.rounds).toBe(0);
    expect(runner.status().phase).toBe("waiting");

    clock += 11 * 60_000;
    touch();
    await runner.runNow();
    expect(sync.rounds).toBe(1);
    expect(runner.status().phase).toBe("idle");
  });

  it("calls a lost network offline and anything else a failure", async () => {
    sync.failure = new SyncError("unavailable");
    await runner.runNow();
    expect(runner.status().phase).toBe("offline");
    sync.failure = new Error("EACCES /secret/path");
    await runner.runNow();
    expect(runner.status()).toMatchObject({
      phase: "error",
      message: "failed",
    });
    sync.failure = undefined;
    await runner.runNow();
    expect(runner.status().phase).toBe("idle");
  });

  it("still says why it stopped after the round under way", async () => {
    let open = () => undefined as void;
    sync.gate = new Promise((resolve) => (open = resolve));
    sync.failure = new SyncError("unavailable");
    const round = runner.runNow();
    await vi.waitFor(() => expect(sync.rounds).toBe(1));
    const failed = runner.fail("cloud-deleted");
    open();
    await Promise.all([round, failed]);
    expect(runner.status()).toMatchObject({
      phase: "error",
      message: "cloud-deleted",
    });
  });

  it("does not sync a folder that is not there", async () => {
    await rm(root, { recursive: true });
    await runner.runNow();
    expect(sync.rounds).toBe(0);
    expect(runner.status().message).toBe("folder-missing");
  });

  it("asks when many files would be deleted", () => {
    sync.phase = { ...sync.phase, phase: "paused" };
    expect(runner.status()).toMatchObject({
      phase: "error",
      message: "many-deletions",
    });
    sync.phase = {
      ...sync.phase,
      phase: "waiting",
      message: "folder-unavailable",
    };
    expect(runner.status()).toMatchObject({
      phase: "error",
      message: "folder-missing",
    });
  });

  it("settles a conflict once the other version is gone", async () => {
    await mkdir(path.join(root, "docs"));
    await writeFile(path.join(root, "docs/a.md"), "merged");
    await writeFile(path.join(root, "docs/a (Mac).md"), "other");
    sync.found = [
      {
        id: "c",
        kind: "both-changed",
        path: "f/docs/a.md",
        copyPath: "f/docs/a (Mac).md",
        createdAt: 1,
      },
    ];
    await runner.runNow();
    expect(sync.resolved).toEqual([]);
    await rm(path.join(root, "docs/a (Mac).md"));
    await runner.runNow();
    expect(sync.resolved).toEqual([["c", "this"]]);
  });
});

it("never leads out of the project's folder", () => {
  const folders = [{ id: "f", path: "/work" }];
  expect(pathOnDevice(folders, "f/a/b.md")).toBe(path.resolve("/work/a/b.md"));
  expect(pathOnDevice(folders, "f/../etc/passwd")).toBeUndefined();
  expect(pathOnDevice(folders, "f/")).toBeUndefined();
  expect(pathOnDevice(folders, "x/a")).toBeUndefined();
});

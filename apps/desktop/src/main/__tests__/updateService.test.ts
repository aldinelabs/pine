// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  DownloadUpdateResult,
  PineReleaseNotes,
  PineUpdateEvent,
  UpdateCheckResult,
} from "../../shared/updates";
import { DownloadConnectionError } from "../updateDownload";
import { UpdateService } from "../updateService";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const available = (version: string): UpdateCheckResult => ({
  status: "available",
  update: {
    changelog: `- What ${version} brings`,
    internalVersion: "abc1234",
    publishedAt: "2026-12-26T12:00:00.000Z",
    version,
  },
});

describe("update service", () => {
  let folder: string;
  let file: string;
  let events: PineUpdateEvent[];
  let services: UpdateService[];
  const updater = {
    check: vi.fn<() => Promise<UpdateCheckResult>>(),
    download: vi.fn<() => Promise<DownloadUpdateResult>>(),
    install: vi.fn<() => Promise<unknown>>(),
    notesSince: vi.fn<(since: string) => Promise<PineReleaseNotes[]>>(),
  };

  beforeEach(async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "Date"],
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    folder = await mkdtemp(path.join(tmpdir(), "pine-update-service-"));
    file = path.join(folder, "update-state.json");
    events = [];
    services = [];
    updater.check.mockReset().mockResolvedValue(available("1.1.0"));
    updater.download.mockReset().mockResolvedValue({ ready: true });
    updater.install.mockReset().mockResolvedValue({ started: true });
    updater.notesSince.mockReset().mockResolvedValue([]);
  });
  afterEach(async () => {
    for (const service of services) {
      service.stop();
      await service.settled();
    }
    vi.useRealTimers();
    vi.restoreAllMocks();
    await rm(folder, { recursive: true });
  });

  function create(currentVersion = "1.0.0"): UpdateService {
    const service = new UpdateService({
      currentVersion,
      emit: (event) => events.push(event),
      file,
      updater,
    });
    services.push(service);
    return service;
  }
  const saved = async (service: UpdateService): Promise<unknown> => {
    await service.settled();
    return JSON.parse(await readFile(file, "utf8")) as unknown;
  };
  /** Lets the work a check or a timer began run to its end. */
  const advance = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

  it("downloads a new version by itself and checks every hour", async () => {
    const service = create();
    await service.start();
    await advance();
    expect(service.state()).toMatchObject({
      phase: "ready",
      update: { version: "1.1.0" },
    });
    await advance(HOUR - 1);
    expect(updater.check).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(updater.check).toHaveBeenCalledTimes(2);
    // The same version stays ready.
    expect(updater.download).toHaveBeenCalledTimes(1);
    expect(service.state().phase).toBe("ready");
  });

  it("checks when the user comes back, but not at every switch", async () => {
    updater.check.mockResolvedValue({ status: "current" });
    const service = create();
    await service.start();
    service.focus();
    await advance(5 * MINUTE - 1);
    service.focus();
    await advance();
    expect(updater.check).toHaveBeenCalledTimes(1);
    await advance(1);
    service.focus();
    await advance();
    expect(updater.check).toHaveBeenCalledTimes(2);
    // The hour counts from the latest check.
    await advance(HOUR - 1);
    expect(updater.check).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(updater.check).toHaveBeenCalledTimes(3);
  });

  it("goes on at once when the network is back", async () => {
    updater.download.mockRejectedValueOnce(new DownloadConnectionError("lost"));
    const service = create();
    await service.start();
    await advance();
    expect(service.state().phase).toBe("available");
    service.online();
    await advance();
    expect(updater.download).toHaveBeenCalledTimes(2);
    expect(service.state().phase).toBe("ready");
  });

  it("leaves a download that failed otherwise its turn when online", async () => {
    updater.download.mockRejectedValueOnce(new Error("damaged"));
    const service = create();
    await service.start();
    await advance();
    service.online();
    await advance();
    expect(updater.check).toHaveBeenCalledTimes(2);
    expect(updater.download).toHaveBeenCalledTimes(1);
  });

  it("prepares a newer version that comes out while one is ready", async () => {
    const service = create();
    await service.start();
    await advance();
    updater.check.mockResolvedValue(available("1.2.0"));
    await advance(2 * HOUR);
    expect(updater.download).toHaveBeenCalledTimes(2);
    expect(service.state()).toMatchObject({
      phase: "ready",
      update: { version: "1.2.0" },
    });
  });

  it("drops a version that was withdrawn", async () => {
    const service = create();
    await service.start();
    await advance();
    updater.check.mockResolvedValue({ status: "current" });
    await service.check();
    expect(service.state()).toMatchObject({ phase: "idle" });
    expect(service.state().update).toBeUndefined();
  });

  it("tries a lost connection again soon, then less often", async () => {
    updater.download.mockRejectedValue(new DownloadConnectionError("offline"));
    const service = create();
    await service.start();
    await advance();
    expect(service.state()).toMatchObject({
      failure: { message: "offline", step: "download" },
      phase: "available",
    });
    let attempts = 1;
    for (const minutes of [1, 5, 15, 30, 60, 60]) {
      await advance(minutes * MINUTE - 1);
      expect(updater.download).toHaveBeenCalledTimes(attempts);
      await advance(1);
      attempts += 1;
      expect(updater.download).toHaveBeenCalledTimes(attempts);
    }
    updater.download.mockResolvedValue({ ready: true });
    await advance(HOUR);
    expect(service.state().phase).toBe("ready");
    expect(service.state().failure).toBeUndefined();
  });

  it("does not download a broken release again and again", async () => {
    updater.download.mockRejectedValue(new Error("integrity"));
    const service = create();
    await service.start();
    await advance(24 * HOUR);
    // After 2 and 6 more hours; the next one waits a day.
    expect(updater.download).toHaveBeenCalledTimes(3);
    // The user need not wait, and neither does a repaired release.
    await service.check({ asked: true });
    expect(updater.download).toHaveBeenCalledTimes(4);
    await advance();
    updater.check.mockResolvedValue(available("1.1.1"));
    updater.download.mockResolvedValue({ ready: true });
    await advance(2 * HOUR);
    expect(service.state()).toMatchObject({
      phase: "ready",
      update: { version: "1.1.1" },
    });
  });

  it("checks again soon when Pine starts without a connection", async () => {
    updater.check.mockRejectedValueOnce(new Error("offline"));
    const service = create();
    await service.start();
    expect(service.state().phase).toBe("idle");
    await advance(MINUTE);
    expect(service.state().phase).toBe("ready");
    updater.check.mockRejectedValueOnce(new Error("offline"));
    await expect(service.check({ asked: true })).rejects.toThrow("offline");
    expect(service.state().phase).toBe("ready");
  });

  it("only offers the version when automatic downloads are off", async () => {
    const service = create();
    service.setAutomatic(false);
    expect(await saved(service)).toMatchObject({ automatic: false });
    const next = create();
    await next.start();
    await next.check({ asked: true });
    expect(next.state()).toMatchObject({
      automatic: false,
      phase: "available",
    });
    expect(updater.download).not.toHaveBeenCalled();
    // Asked for, it downloads; and so it does once turned on again.
    updater.download.mockRejectedValueOnce(new DownloadConnectionError("no"));
    await next.download();
    await advance(HOUR);
    expect(updater.download).toHaveBeenCalledTimes(1);
    next.setAutomatic(true);
    await advance();
    expect(next.state().phase).toBe("ready");
  });

  it("keeps the version of a running download and passes its progress on", async () => {
    let finish!: (result: DownloadUpdateResult) => void;
    updater.download.mockReturnValue(
      new Promise((resolve) => (finish = resolve)),
    );
    const service = create();
    await service.start();
    await service.check({ asked: true });
    expect(updater.check).toHaveBeenCalledTimes(1);
    events.length = 0;
    for (const percent of [1, 2, 3, 100])
      service.onProgress({
        percent,
        totalBytes: 100,
        transferredBytes: percent,
      });
    // Chunks arrive faster than anyone can see.
    expect(events).toMatchObject([
      { progress: { percent: 1 }, type: "progress" },
      { progress: { percent: 100 }, type: "progress" },
    ]);
    finish({ ready: true });
    await advance();
    expect(service.state().phase).toBe("ready");
  });

  it("stays ready when the installer does not start", async () => {
    const service = create();
    await service.install();
    expect(updater.install).not.toHaveBeenCalled();
    await service.start();
    await advance();
    updater.install.mockRejectedValueOnce(new Error("Move Pine.app"));
    await expect(service.install()).rejects.toThrow("Move Pine.app");
    expect(service.state()).toMatchObject({
      failure: { message: "Move Pine.app", step: "install" },
      phase: "ready",
    });
    await service.install();
    expect(service.state().phase).toBe("installing");
    // A check must not drop the version being installed.
    await service.check();
    expect(updater.check).toHaveBeenCalledTimes(1);
  });

  describe("notes after an update", () => {
    it("shows what was downloaded once the new version runs", async () => {
      const old = create("1.0.0");
      await old.start();
      await advance();
      await old.settled();
      expect(old.state().updatedNotes).toBeUndefined();

      updater.check.mockResolvedValue({ status: "current" });
      const updated = create("1.1.0");
      await updated.start();
      expect(updated.state().updatedNotes).toMatchObject({
        changelog: "- What 1.1.0 brings",
        version: "1.1.0",
      });
      // Quitting before closing them shows them again; closing does not.
      await updated.settled();
      const again = create("1.1.0");
      await again.start();
      expect(again.state().updatedNotes).toBeDefined();
      again.dismissNotes();
      expect(again.state().updatedNotes).toBeUndefined();
      expect(await saved(again)).toEqual({
        automatic: true,
        seenVersion: "1.1.0",
      });
      const last = create("1.1.0");
      await last.start();
      expect(last.state().updatedNotes).toBeUndefined();
    });

    it("stays quiet on the old version while an update is ready", async () => {
      const old = create("1.0.0");
      await old.start();
      await advance();
      await old.settled();
      const reopened = create("1.0.0");
      await reopened.start();
      await advance();
      expect(reopened.state().updatedNotes).toBeUndefined();
    });

    it("looks them up after an update by hand", async () => {
      await writeFile(file, JSON.stringify({ seenVersion: "1.0.0" }));
      updater.check.mockResolvedValue({ status: "current" });
      const releases = [{ changelogs: { "en-US": "- New" }, version: "1.1.0" }];
      updater.notesSince.mockResolvedValue(releases);
      const service = create("1.1.0");
      await service.start();
      await advance();
      expect(updater.notesSince).toHaveBeenCalledWith("1.0.0");
      expect(service.state().updatedNotes).toEqual({
        changelog: "",
        releases,
        version: "1.1.0",
      });
    });

    it.each([
      ["a new installation", undefined],
      ["a damaged file", "{"],
      ["an older version than before", '{"seenVersion":"2.0.0"}'],
    ])("shows nothing after %s", async (_case, content) => {
      if (content) await writeFile(file, content);
      updater.check.mockResolvedValue({ status: "current" });
      const service = create("1.1.0");
      await service.start();
      await advance();
      expect(service.state()).toMatchObject({ automatic: true, phase: "idle" });
      expect(service.state().updatedNotes).toBeUndefined();
      expect(updater.notesSince).not.toHaveBeenCalled();
      expect(await saved(service)).toMatchObject({ seenVersion: "1.1.0" });
    });
  });
});

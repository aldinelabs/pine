import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PineUpdateState, UpdateEventListener } from "@/shared/updates";
import { useUpdaterStore } from "../updater";

const update = {
  changelog: "- Improved updates",
  internalVersion: "abc1234",
  publishedAt: "2026-09-10T12:00:00.000Z",
  version: "1.1.0",
};
const downloading: PineUpdateState = {
  automatic: true,
  phase: "downloading",
  update,
};

describe("updater store", () => {
  let listener: UpdateEventListener;
  let current: PineUpdateState;

  beforeEach(() => {
    setActivePinia(createPinia());
    current = { automatic: true, phase: "idle" };
    window.pine = {
      checkForUpdate: vi.fn().mockResolvedValue(undefined),
      getUpdateState: vi.fn(() => Promise.resolve(current)),
      installUpdate: vi.fn().mockRejectedValue(new Error("no")),
      onUpdateEvent: vi.fn((next: UpdateEventListener) => {
        listener = next;
        return () => undefined;
      }),
      platform: "darwin",
    } as unknown as typeof window.pine;
  });

  it("follows the main process, and initializes only once", async () => {
    current = { ...downloading };
    const store = useUpdaterStore();
    store.initialize();
    store.initialize();
    expect(window.pine.onUpdateEvent).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(store.phase).toBe("downloading"));
    listener({
      progress: { percent: 42, totalBytes: 100, transferredBytes: 42 },
      type: "progress",
    });
    expect(store.percent).toBe(42);
    expect(store.update).toEqual(update);
    listener({ state: { ...downloading, phase: "ready" }, type: "state" });
    expect(store.phase).toBe("ready");
    // Pine checks by itself in the main process, once for all windows.
    expect(window.pine.checkForUpdate).not.toHaveBeenCalled();
  });

  it("checks before opening and shares concurrent checks", async () => {
    const store = useUpdaterStore();
    let finish!: () => void;
    vi.mocked(window.pine.checkForUpdate!).mockReturnValueOnce(
      new Promise((resolve) => (finish = resolve)),
    );
    const opening = store.checkAndOpenDialog();
    const duplicate = store.check();
    expect(store.isChecking).toBe(true);
    expect(store.isDialogOpen).toBe(false);
    current = downloading;
    finish();
    await Promise.all([opening, duplicate]);
    expect(window.pine.checkForUpdate).toHaveBeenCalledTimes(1);
    expect(store.isDialogOpen).toBe(true);
    expect(store.isChecking).toBe(false);
  });

  it("keeps a known release when the check fails", async () => {
    current = { ...downloading, phase: "ready" };
    vi.mocked(window.pine.checkForUpdate!).mockRejectedValueOnce(
      new Error("offline"),
    );
    const store = useUpdaterStore();
    await store.checkAndOpenDialog();
    expect(store.checkFailed).toBe(true);
    expect(store.phase).toBe("ready");
    expect(store.isDialogOpen).toBe(true);
    await expect(store.install()).resolves.toBeUndefined();
  });

  it.each<[string, Partial<PineUpdateState>, boolean]>([
    ["nothing is new", { phase: "idle", update: undefined }, false],
    ["it downloads", {}, true],
    ["it is ready", { phase: "ready" }, true],
    ["a failed download waits for its next try", { phase: "available" }, false],
    [
      "the user has to start the download",
      { automatic: false, phase: "available" },
      true,
    ],
  ])("tells the sidebar when %s: %o", (_case, state, isShown) => {
    const store = useUpdaterStore();
    store.state = { ...downloading, ...state };
    expect(store.isInSidebar).toBe(isShown);
  });
});

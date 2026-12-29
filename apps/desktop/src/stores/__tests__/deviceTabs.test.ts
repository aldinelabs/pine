import { flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionMovesChange } from "@/shared/sessionMoves";
import { useContentTabsStore } from "../contentTabs";
import { useSessionStore } from "../session";
import { useSessionMovesStore } from "../sessionMoves";

const studio = { id: "b", name: "Studio", kind: "desktop" as const };
const mini = { id: "c", name: "Mini", kind: "desktop" as const };
const attachment = { path: "/a.txt", name: "a.txt" } as never;

function freshStore() {
  setActivePinia(createPinia());
  return useContentTabsStore();
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe("a draft that goes on elsewhere", () => {
  it("stays in its tab and can return as it was", () => {
    const tabs = freshStore();
    const { id } = tabs.createSessionTab({
      projectId: "p",
      reuseDraft: false,
      mutators: [{ kind: "activate-authoring", target: "skill" }],
    });
    tabs.setAttachments(id, [attachment]);
    const before = tabs.tabs.find((tab) => tab.id === id);
    expect(tabs.sendDraftTo(id, studio)).toBe(true);
    expect(tabs.tabs.at(-1)).toMatchObject({ id, kind: "device" });
    expect(tabs.sendDraftTo(id, mini)).toBe(true);
    expect(tabs.tabs.at(-1)).toMatchObject({ device: mini });
    tabs.returnDraft(id);
    expect(tabs.tabs.at(-1)).toEqual(before);
    expect(tabs.attachmentsFor(id)).toEqual([attachment]);
  });

  it("cannot return once it has begun there", () => {
    const tabs = freshStore();
    const { id } = tabs.tabs[0];
    tabs.sendDraftTo(id, studio);
    tabs.updateDeviceTab(id, {
      sessionId: "s",
      deviceProjectId: "there",
      label: "Report",
    });
    tabs.returnDraft(id);
    expect(tabs.tabs).toEqual([
      expect.objectContaining({
        id,
        kind: "device",
        sessionId: "s",
        deviceProjectId: "there",
        label: "Report",
      }),
    ]);
    expect(tabs.tabs[0]).not.toHaveProperty("draft");
  });
});

describe("tabs of conversations on other devices", () => {
  it("open once for each device and conversation", () => {
    const tabs = freshStore();
    const first = tabs.openOnDevice(studio, { sessionId: "s" });
    expect(tabs.openOnDevice(studio, { sessionId: "s" }).id).toBe(first.id);
    expect(tabs.openOnDevice(mini, { sessionId: "s" }).id).not.toBe(first.id);
  });

  it("replace one another while only glanced at", () => {
    const tabs = freshStore();
    tabs.openOnDevice(studio, { sessionId: "1" }, { preview: true });
    tabs.openOnDevice(studio, { sessionId: "2" }, { preview: true });
    expect(tabs.tabs.filter((tab) => tab.kind === "device")).toHaveLength(1);
  });

  it("come back after a restart and after closing, drafts as drafts here", () => {
    const tabs = freshStore();
    const draft = tabs.tabs[0].id;
    const { id } = tabs.openOnDevice(studio, {
      sessionId: "s",
      projectId: "there",
      label: "Report",
    });
    tabs.close(id, id);
    expect(tabs.reopenClosedTab()).toMatchObject({ sessionId: "s" });
    tabs.sendDraftTo(draft, studio);
    const restored = freshStore();
    expect(restored.tabs).toEqual([
      expect.objectContaining({ id: draft, kind: "session", state: "draft" }),
      expect.objectContaining({
        id,
        kind: "device",
        device: studio,
        sessionId: "s",
      }),
    ]);
  });
});

describe("a conversation that moves", () => {
  let announce: (change: SessionMovesChange) => void;
  const findMoved = vi.fn();

  function setUp() {
    const tabs = freshStore();
    vi.spyOn(useSessionStore(), "rejoin").mockResolvedValue(undefined);
    findMoved.mockReset().mockResolvedValue({
      ok: true,
      device: studio,
      projectId: "there",
    });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        sessionMoves: {
          findMoved,
          onChanged: (listener: typeof announce) => {
            announce = listener;
          },
        },
      },
    });
    useSessionMovesStore().listen();
    return tabs;
  }
  const report = (phase: "waiting" | "away") =>
    announce({
      projectId: "p",
      syncsConversations: false,
      moves: { s: { phase, device: studio } },
    });

  it("shows on the other device in the tab it had", async () => {
    const tabs = setUp();
    const { id } = tabs.openSession({ id: "s", name: "Report" } as never, "p");
    report("waiting");
    await flushPromises();
    expect(findMoved).not.toHaveBeenCalled();
    report("away");
    await flushPromises();
    expect(tabs.tabs.at(-1)).toMatchObject({
      id,
      kind: "device",
      sessionId: "s",
      deviceProjectId: "there",
    });
  });

  it("leaves alone what moved before, or has no tab here", async () => {
    const tabs = setUp();
    tabs.openSession({ id: "s" } as never, "p");
    report("away");
    await flushPromises();
    expect(findMoved).not.toHaveBeenCalled();
    tabs.removeSession("s", "");
    report("waiting");
    report("away");
    await flushPromises();
    expect(findMoved).not.toHaveBeenCalled();
  });

  it("stays readable here when the device cannot be found", async () => {
    const tabs = setUp();
    findMoved.mockResolvedValue({ ok: false, problem: "offline" });
    tabs.openSession({ id: "s" } as never, "p");
    report("waiting");
    report("away");
    await flushPromises();
    expect(tabs.tabs.at(-1)).toMatchObject({ kind: "session" });
  });

  it("comes back into the tab that showed it from there", () => {
    const tabs = setUp();
    const { id } = tabs.openOnDevice(studio, { sessionId: "s", label: "R" });
    announce({
      projectId: "p",
      syncsConversations: false,
      moves: {},
      arrived: ["s"],
    });
    expect(tabs.tabs.at(-1)).toEqual({
      id,
      kind: "session",
      state: "bound",
      projectId: "p",
      sessionId: "s",
      label: "R",
    });
  });

  it("does not leave two tabs of it here", () => {
    const tabs = setUp();
    const here = tabs.openSession({ id: "s" } as never, "p");
    const there = tabs.openOnDevice(studio, { sessionId: "s" });
    tabs.setActiveTab(there.id);
    announce({
      projectId: "p",
      syncsConversations: false,
      moves: {},
      arrived: ["s"],
    });
    expect(tabs.tabs.map(({ id }) => id)).not.toContain(there.id);
    expect(tabs.fallbackActiveTabId).toBe(here.id);
  });
});

describe("without the cloud features", () => {
  it("shows no other device, and keeps what was written", () => {
    const tabs = freshStore();
    const { id } = tabs.createSessionTab({ projectId: "p", reuseDraft: false });
    tabs.setAttachments(id, [attachment]);
    tabs.sendDraftTo(id, studio);
    const there = tabs.openOnDevice(studio, { sessionId: "s" });
    tabs.closeDeviceTabs();
    expect(tabs.tabs.map(({ kind }) => kind)).not.toContain("device");
    expect(tabs.tabs.map((tab) => tab.id)).toContain(id);
    expect(tabs.tabs.map((tab) => tab.id)).not.toContain(there.id);
    expect(tabs.attachmentsFor(id)).toEqual([attachment]);
  });

  it("always leaves a tab, and no closed one that would reopen", () => {
    const tabs = freshStore();
    const [first] = tabs.tabs;
    const there = tabs.openOnDevice(
      studio,
      { sessionId: "s" },
      { inTabId: first.id },
    );
    expect(tabs.tabs).toEqual([there]);
    tabs.closeDeviceTabs();
    expect(tabs.tabs).toHaveLength(1);
    expect(tabs.tabs[0]).toMatchObject({ kind: "session" });
  });
});

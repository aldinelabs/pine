import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watch } from "vue";
import {
  DRAFT_WORKBENCH_KEY,
  WORKBENCH_STORAGE_KEY,
  WORKBENCH_WIDTH_STORAGE_KEY,
  useWorkbenchStore,
} from "../workbench";
import { useSessionStore } from "../session";
import { widthMode } from "@/lib/workbenchLayout";
import type { PineSessionSummary } from "@/shared/sessions";

beforeEach(() => {
  window.localStorage.clear();
  setActivePinia(createPinia());
});

afterEach(() => {
  Reflect.deleteProperty(window, "pine");
});

/** Holds each session's resume until the returned function is called. */
function holdResumes(): (sessionId: string) => void {
  const pending = new Map<string, (result: unknown) => void>();
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      loadSessionMessages: vi
        .fn()
        .mockResolvedValue({ hasMore: false, messages: [] }),
      resumeSession: vi.fn(
        ({ sessionId }: { sessionId: string }) =>
          new Promise((resolve) => pending.set(sessionId, resolve)),
      ),
    },
  });
  return (sessionId) =>
    pending.get(sessionId)?.({ session: { id: sessionId } });
}

/** Records every change of the column, even within one tick. */
function recordOpen(store: ReturnType<typeof useWorkbenchStore>): boolean[] {
  const changes: boolean[] = [];
  watch(
    () => store.activeLayout.open,
    (open) => changes.push(open),
    { flush: "sync" },
  );
  return changes;
}

it("starts closed and toggles the active session's workbench", () => {
  const store = useWorkbenchStore();

  expect(store.activeKey).toBe(DRAFT_WORKBENCH_KEY);
  expect(store.activeLayout.open).toBe(false);
  store.toggle();
  expect(store.activeLayout).toMatchObject({
    open: true,
    top: "artifacts",
    bottom: "preview",
  });
});

it("keeps each session's layout apart and lets new sessions inherit the draft's", () => {
  const store = useWorkbenchStore();
  store.apply(DRAFT_WORKBENCH_KEY, {
    kind: "arrange",
    top: "preview",
    bottom: null,
  });
  store.apply("session-1", {
    kind: "open",
    panel: "artifacts",
    position: "top",
  });

  expect(store.layoutFor("session-1")).toMatchObject({
    open: true,
    top: "artifacts",
    bottom: null,
  });
  expect(store.layoutFor("session-2")).toMatchObject({
    open: true,
    top: "preview",
  });
  expect(store.layoutFor(DRAFT_WORKBENCH_KEY).top).toBe("preview");
});

it("starts a new conversation collapsed, with the layout of the session it leaves", () => {
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  store.apply("session-1", {
    kind: "arrange",
    top: "tasks",
    bottom: "preview",
  });
  store.present("session-1", {
    target: { source: "presented", path: "/tmp/report.pdf" },
  });

  sessionStore.activeSession = { id: "session-1" } as PineSessionSummary;
  store.setSplit(70);
  sessionStore.activeSession = null;

  expect(store.activeKey).toBe(DRAFT_WORKBENCH_KEY);
  expect(store.activeLayout).toMatchObject({
    open: false,
    top: "tasks",
    bottom: "preview",
    split: 70,
    preview: null,
  });
});

it("remembers layouts across stores, a new conversation's collapsed", () => {
  const store = useWorkbenchStore();
  store.setOpen(true);
  store.setSplit(65);
  expect(
    JSON.parse(window.localStorage.getItem(WORKBENCH_STORAGE_KEY) ?? "{}"),
  ).toMatchObject({ [DRAFT_WORKBENCH_KEY]: { open: true, split: 65 } });

  setActivePinia(createPinia());
  expect(useWorkbenchStore().activeLayout).toMatchObject({
    open: false,
    split: 65,
  });
});

it("stores a dragged split once the drag ends", () => {
  const store = useWorkbenchStore();
  store.setOpen(true);
  const stored = () =>
    JSON.parse(window.localStorage.getItem(WORKBENCH_STORAGE_KEY) ?? "{}")[
      DRAFT_WORKBENCH_KEY
    ]?.split;
  const before = stored();

  store.setSplit(40, { persist: false });
  store.setSplit(45, { persist: false });
  expect(store.activeLayout.split).toBe(45);
  expect(stored()).toBe(before);

  store.saveSplit();
  expect(stored()).toBe(45);

  setActivePinia(createPinia());
  expect(useWorkbenchStore().activeLayout.split).toBe(45);
});

it("ignores corrupt storage", () => {
  window.localStorage.setItem(WORKBENCH_STORAGE_KEY, "{not json");
  expect(useWorkbenchStore().activeLayout.open).toBe(false);
});

it("shares one clamped width and stores it when a drag ends", () => {
  const store = useWorkbenchStore();
  expect(store.width).toBe(400);

  store.setResizing(true);
  store.setWidth(512.4);
  store.setWidth(9999);
  expect(store.width).toBe(720);
  expect(window.localStorage.getItem(WORKBENCH_WIDTH_STORAGE_KEY)).toBeNull();
  store.setWidth(512);
  store.setResizing(false);
  expect(store.isResizing).toBe(false);

  setActivePinia(createPinia());
  expect(useWorkbenchStore().width).toBe(512);
});

it("falls back to the default width for a stored non-number", () => {
  window.localStorage.setItem(WORKBENCH_WIDTH_STORAGE_KEY, "wide");
  expect(useWorkbenchStore().width).toBe(400);
});

it("highlights a card until the user reaches it or it leaves", () => {
  const store = useWorkbenchStore();
  store.apply(DRAFT_WORKBENCH_KEY, {
    kind: "arrange",
    top: "artifacts",
    bottom: "tasks",
    highlight: "tasks",
  });
  // Every card the agent brings into view pulses, not only the named one.
  expect(store.isHighlighted("tasks")).toBe(true);
  expect(store.isHighlighted("artifacts")).toBe(true);

  store.acknowledge("artifacts");
  store.acknowledge("tasks");
  expect(store.isHighlighted("tasks")).toBe(false);

  store.apply(DRAFT_WORKBENCH_KEY, {
    kind: "open",
    panel: "tasks",
    highlight: true,
  });
  expect(store.isHighlighted("tasks")).toBe(true);
  store.closeCard("tasks");
  expect(store.isHighlighted("tasks")).toBe(false);
  // Reopening the card does not bring back a dropped highlight.
  store.showPanel("bottom", "tasks");
  expect(store.isHighlighted("tasks")).toBe(false);
});

it("keeps a background session's highlight for when it becomes active", () => {
  const store = useWorkbenchStore();
  store.apply("session-1", { kind: "open", panel: "preview", highlight: true });

  expect(store.isHighlighted("preview")).toBe(false);
  expect(
    JSON.stringify(
      JSON.parse(window.localStorage.getItem(WORKBENCH_STORAGE_KEY) ?? "{}"),
    ),
  ).not.toContain("highlight");
});

it("empties the preview card but keeps it in place", () => {
  const store = useWorkbenchStore();
  store.preview({ target: { source: "presented", path: "/tmp/report.pdf" } });
  expect(store.panelPosition("preview")).toBe("bottom");

  store.clearPreview();
  expect(store.activeLayout).toMatchObject({
    open: true,
    bottom: "preview",
    preview: null,
  });
});

it("moves a side chat below up when the card above it closes", () => {
  const store = useWorkbenchStore();
  store.showPanel("top", "artifacts");
  store.showPanel("bottom", "side-chat");

  store.closeCard("artifacts");

  expect(store.activeLayout).toMatchObject({
    open: true,
    top: "side-chat",
    bottom: null,
  });
});

it("never keeps the side chat as the card to reopen", () => {
  const store = useWorkbenchStore();
  store.showSideChat();
  expect(store.activeLayout).toMatchObject({ open: true, top: "side-chat" });

  store.closeCard("side-chat");

  expect(store.activeLayout.open).toBe(false);
  expect(store.activeLayout.top).not.toBe("side-chat");
});

it("reopens with the default cards after the last card closed", () => {
  const store = useWorkbenchStore();
  store.apply(DRAFT_WORKBENCH_KEY, {
    kind: "arrange",
    top: "tasks",
    bottom: null,
    split: 70,
  });
  store.closeCard("tasks");
  expect(store.activeLayout.open).toBe(false);

  store.toggle();
  expect(store.activeLayout).toMatchObject({
    open: true,
    top: "artifacts",
    bottom: "preview",
    split: 50,
  });

  // Collapsing with the toggle keeps the cards as they were.
  store.showPanel("bottom", "tasks");
  store.toggle();
  store.toggle();
  expect(store.activeLayout).toMatchObject({
    open: true,
    top: "artifacts",
    bottom: "tasks",
  });
});

it("starts a new conversation without the side chat of the one it leaves", () => {
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  sessionStore.activeSession = { id: "session-1" } as PineSessionSummary;
  store.showPanel("top", "artifacts");
  store.showSideChat();
  expect(store.activeLayout).toMatchObject({
    top: "side-chat",
    bottom: "artifacts",
  });

  sessionStore.activeSession = null;
  expect(store.activeLayout).toMatchObject({
    open: false,
    top: "artifacts",
    bottom: null,
  });

  sessionStore.activeSession = { id: "session-2" } as PineSessionSummary;
  store.closeCard("artifacts");
  store.showSideChat();
  sessionStore.activeSession = null;
  expect(store.activeLayout.open).toBe(false);
  expect(store.activeLayout.top).not.toBe("side-chat");
});

it("shows a file tab's details and comments, closed until asked for", () => {
  const store = useWorkbenchStore();
  store.toggle();
  const sessionLayout = store.activeLayout;

  store.showFile("file-1", { comments: true, commentCount: 2 });
  expect(store.activeKey).toBe("file:file-1");
  expect(store.activeLayout).toMatchObject({
    open: false,
    top: "file-comments",
    bottom: "file-details",
  });

  store.toggle();
  expect(store.isFileOpen("file-1")).toBe(true);
  store.setSplit(30);
  expect(store.activeLayout).toMatchObject({ open: true, split: 30 });
  // Closing either card hides both.
  store.closeCard("file-comments");
  expect(store.activeLayout.open).toBe(false);

  store.showFile("file-2", { comments: false, commentCount: 0 });
  expect(store.activeLayout).toMatchObject({
    open: false,
    top: "file-details",
    bottom: null,
  });

  // Leaving the file tabs brings the session's own cards back, untouched.
  store.showFile("file-1", undefined);
  expect(store.activeKey).toBe("file:file-2");
  store.showFile("file-2", undefined);
  expect(store.activeLayout).toEqual(sessionLayout);
  expect(window.localStorage.getItem(WORKBENCH_STORAGE_KEY)).not.toContain(
    "file:",
  );

  store.setFileOpen("file-1", true);
  store.forgetFile("file-1");
  expect(store.isFileOpen("file-1")).toBe(false);
});

it("keeps a file tab's column while the next session tab resumes", () => {
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  store.setOpen(true, "session-a");
  sessionStore.activeSession = { id: "session-a" } as PineSessionSummary;
  store.setFrontSession("session-a");

  // Session A opens an attachment's full preview in a file tab.
  store.setFrontSession(undefined);
  store.showFile("file-1", { comments: false, commentCount: 0 });
  expect(store.activeLayout.open).toBe(false);

  const opened: boolean[] = [];
  const stop = watch(
    () => store.activeLayout.open,
    (open) => opened.push(open),
    { flush: "sync" },
  );
  // Session B's tab comes to the front; the file tab leaves it before the
  // session store has resumed B.
  store.setFrontSession("session-b");
  store.showFile("file-1", undefined);
  expect(store.activeLayout.open).toBe(false);
  sessionStore.activeSession = { id: "session-b" } as PineSessionSummary;
  stop();

  expect(store.activeKey).toBe("session-b");
  expect(opened).toEqual([]);
});

it("returns from a file tab to its own session's column", () => {
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  store.setOpen(true, "session-a");
  sessionStore.activeSession = { id: "session-a" } as PineSessionSummary;
  store.setFrontSession(undefined);
  store.showFile("file-1", { comments: false, commentCount: 0 });

  store.setFrontSession("session-a");
  store.showFile("file-1", undefined);
  expect(store.activeKey).toBe("session-a");
  expect(store.activeLayout.open).toBe(true);

  // A later switch between session tabs waits on the session as before.
  store.setFrontSession("session-b");
  expect(store.activeKey).toBe("session-a");
});

it("keeps the column closed while no tab is open", () => {
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  store.setOpen(true, "session-a");
  store.setOpen(false, "session-b");
  sessionStore.activeSession = { id: "session-a" } as PineSessionSummary;
  store.setFrontSession("session-a");
  expect(store.activeLayout.open).toBe(true);

  const opened: boolean[] = [];
  const stop = watch(
    () => store.activeLayout.open,
    (open) => opened.push(open),
    { flush: "sync" },
  );
  // The last tab closes: the column closes and cannot be toggled open.
  store.setFrontSession(null);
  expect(store.isTabless).toBe(true);
  store.toggle();
  expect(store.activeLayout.open).toBe(false);
  expect(store.layoutFor("session-a").open).toBe(true);

  // Session B's tab opens before the session store has resumed it.
  store.setFrontSession("session-b");
  expect(store.activeLayout.open).toBe(false);
  sessionStore.activeSession = { id: "session-b" } as PineSessionSummary;
  stop();

  expect(opened).toEqual([false]);
  expect(store.isTabless).toBe(false);
});

it("restores a tab's own column when it reopens from no tabs", () => {
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  store.setOpen(true, "session-a");
  sessionStore.activeSession = { id: "session-a" } as PineSessionSummary;
  store.setFrontSession(null);
  expect(store.activeLayout.open).toBe(false);

  store.setFrontSession("session-a");
  expect(store.activeLayout.open).toBe(true);

  // Later switches between session tabs are not held closed.
  store.setFrontSession("session-b");
  expect(store.activeLayout.open).toBe(true);
});

it.each([
  { from: true, to: true, changes: [] },
  { from: true, to: false, changes: [false] },
  { from: false, to: true, changes: [true] },
  { from: false, to: false, changes: [] },
])(
  "moves the column at most once while a session resumes ($from to $to)",
  async ({ from, to, changes }) => {
    const finishResume = holdResumes();
    const store = useWorkbenchStore();
    const sessionStore = useSessionStore();
    store.setOpen(from, "session-a");
    store.setOpen(to, "session-b");
    const first = sessionStore.resume("project", "session-a");
    finishResume("session-a");
    await first;
    expect(store.activeLayout.open).toBe(from);

    const recorded = recordOpen(store);
    store.setFrontSession("session-b");
    const second = sessionStore.resume("project", "session-b");
    expect(sessionStore.isResuming).toBe(true);
    expect(store.activeKey).toBe("session-a");
    expect(recorded).toEqual([]);

    finishResume("session-b");
    await second;
    expect(store.activeKey).toBe("session-b");
    expect(recorded).toEqual(changes);
  },
);

it("keeps a file tab's column until the next session has resumed", async () => {
  const finishResume = holdResumes();
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  store.setOpen(false, "session-a");
  store.setOpen(true, "session-b");
  const first = sessionStore.resume("project", "session-a");
  finishResume("session-a");
  await first;
  store.setFrontSession(undefined);
  store.showFile("file-1", { comments: false, commentCount: 0 });
  store.toggle();

  const recorded = recordOpen(store);
  store.setFrontSession("session-b");
  store.showFile("file-1", undefined);
  const second = sessionStore.resume("project", "session-b");
  expect(store.activeKey).toBe("file:file-1");
  finishResume("session-b");
  await second;

  expect(store.activeKey).toBe("session-b");
  expect(recorded).toEqual([]);
});

it("collapses for a resumed session that was never arranged", async () => {
  const finishResume = holdResumes();
  const store = useWorkbenchStore();
  const sessionStore = useSessionStore();
  store.setOpen(true);
  const first = sessionStore.resume("project", "session-a");
  finishResume("session-a");
  await first;
  store.showPanel("top", "tasks");

  const recorded = recordOpen(store);
  const second = sessionStore.resume("project", "session-b");
  finishResume("session-b");
  await second;

  expect(recorded).toEqual([false]);
  expect(store.activeLayout).toMatchObject({ open: false, top: "tasks" });
});

const widen = {
  kind: "arrange",
  top: "preview",
  bottom: null,
  width: "wide",
} as const;

it("widens only the session the agent widened, and never the shared width", () => {
  const store = useWorkbenchStore();
  store.setWidth(450);
  store.apply("other", widen);
  expect(store.width).toBe(450);

  store.apply(DRAFT_WORKBENCH_KEY, widen);
  // The column waits until the window has made room.
  expect(store.width).toBe(450);
  store.applyOwnWidth(store.ownWidth);
  expect(store.width).toBe(720);
  expect(store.sharedWidth).toBe(450);
  // Another arrangement keeps the width unless it names one.
  store.apply(DRAFT_WORKBENCH_KEY, {
    kind: "arrange",
    top: "files",
    bottom: null,
  });
  expect(store.width).toBe(720);

  store.apply(DRAFT_WORKBENCH_KEY, { ...widen, width: "standard" });
  store.applyOwnWidth(store.ownWidth);
  expect(store.width).toBe(450);
});

it("keeps the conversation readable and holds a width for the window", () => {
  const store = useWorkbenchStore();
  store.apply(DRAFT_WORKBENCH_KEY, widen);
  store.applyOwnWidth(store.ownWidth);
  store.setWidthRoom(560);
  expect(store.width).toBe(560);
  // Never narrower than the usual width, however little room there is.
  store.setWidthRoom(384);
  expect(store.width).toBe(400);
  store.setWidthRoom(2000);
  expect(store.width).toBe(720);
  store.holdWidth(400);
  expect(store.width).toBe(400);
});

it("lets the user size a widened session on its own, and stores it", () => {
  const store = useWorkbenchStore();
  store.apply(DRAFT_WORKBENCH_KEY, widen);
  store.applyOwnWidth(store.ownWidth);
  store.setResizing(true);
  store.setWidthByUser(600);
  store.setResizing(false);
  expect(store.width).toBe(600);
  expect(store.sharedWidth).toBe(400);
  expect(widthMode(store.activeLayout, store.sharedWidth)).toBe("custom");

  setActivePinia(createPinia());
  const reloaded = useWorkbenchStore();
  expect(reloaded.layoutFor(DRAFT_WORKBENCH_KEY)).toMatchObject({
    width: 600,
    widthByUser: true,
  });
  reloaded.setOpen(true);
  reloaded.resetWidth();
  expect(reloaded.width).toBe(400);
  expect(widthMode(reloaded.activeLayout, 400)).toBe("custom");
});

it("remembers a drag of the shared width as the user's choice in that session", () => {
  const store = useWorkbenchStore();
  store.setOpen(true);
  expect(widthMode(store.activeLayout, store.sharedWidth)).toBe("standard");
  store.setWidthByUser(500);
  expect(store.sharedWidth).toBe(500);
  expect(widthMode(store.activeLayout, store.sharedWidth)).toBe("custom");
  expect(widthMode(store.layoutFor("other"), 500)).toBe("standard");
});

it("starts a new conversation at the shared width", () => {
  const store = useWorkbenchStore();
  const sessions = useSessionStore();
  sessions.activeSession = { id: "refining" } as PineSessionSummary;
  store.apply("refining", widen);
  store.applyOwnWidth(store.ownWidth);
  store.setWidthByUser(640);
  sessions.activeSession = null;
  expect(store.activeKey).toBe(DRAFT_WORKBENCH_KEY);
  store.setOpen(true);
  store.applyOwnWidth(store.ownWidth);
  expect(store.width).toBe(400);
  expect(widthMode(store.activeLayout, store.sharedWidth)).toBe("standard");
});

it("reports a wide column that a small window squeezed as standard", () => {
  const store = useWorkbenchStore();
  store.apply(DRAFT_WORKBENCH_KEY, widen);
  store.applyOwnWidth(store.ownWidth);
  store.setWidth(330);
  expect(widthMode(store.activeLayout, store.sharedWidth)).toBe("standard");
  store.apply(DRAFT_WORKBENCH_KEY, widen);
  expect(widthMode(store.activeLayout, store.sharedWidth)).toBe("wide");
});

it("keeps a new width waiting for the window through a late resize event", () => {
  const store = useWorkbenchStore();
  store.setOpen(true);
  store.apply(DRAFT_WORKBENCH_KEY, widen);
  store.setWidth(401);
  expect(store.width).toBe(401);
  expect(store.ownWidth).toBe(720);
  expect(store.appliedOwnWidth).toBeUndefined();
});

it("never reads as closed while an open layout changes", () => {
  const store = useWorkbenchStore();
  store.setOpen(true);
  const changes = recordOpen(store);
  store.apply(DRAFT_WORKBENCH_KEY, widen);
  store.showPanel("bottom", "files");
  expect(changes).toEqual([]);
  expect(store.activeLayout).toMatchObject({ top: "preview", bottom: "files" });
});

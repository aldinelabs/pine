import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent } from "vue";
import { beforeEach, expect, it, vi } from "vitest";
import { useAttentionFlashStore } from "@/stores/attentionFlash";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useHelpStore } from "@/stores/help";
import { useWorkbenchStore } from "@/stores/workbench";
import type { WebSessionSnapshot } from "@/shared/webControl";
import { useWorkbenchEvents } from "../useWorkbenchEvents";

let listener: ((event: unknown) => void) | undefined;
let snapshot: ((snapshots: WebSessionSnapshot[]) => void) | undefined;

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  setActivePinia(createPinia());
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      respondWorkbenchState: vi.fn(),
      onSessionEvent: vi.fn((next: (event: unknown) => void) => {
        listener = next;
        return () => (listener = undefined);
      }),
      onSessionSnapshot: vi.fn(
        (next: (snapshots: WebSessionSnapshot[]) => void) => {
          snapshot = next;
          return () => (snapshot = undefined);
        },
      ),
    },
  });
});

async function mountListener() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }],
  });
  await router.push("/");
  return mount(
    defineComponent({
      setup() {
        useWorkbenchEvents();
        return () => null;
      },
    }),
    { global: { plugins: [router] } },
  );
}

it("shows a presented file in its session's preview card", async () => {
  const wrapper = await mountListener();
  const target = { source: "presented" as const, path: "/tmp/report.pdf" };

  listener?.({
    type: "present-file",
    projectId: "p1",
    sessionId: "session-1",
    toolCallId: "call-1",
    path: target.path,
    target,
  });

  expect(useWorkbenchStore().layoutFor("session-1")).toMatchObject({
    open: true,
    bottom: "preview",
    preview: { target, toolCallId: "call-1", path: target.path },
  });
  expect(useContentTabsStore().presentedTargetFor("call-1")).toEqual(target);
  // The active draft's workbench is untouched.
  expect(useWorkbenchStore().activeLayout.open).toBe(false);
  wrapper.unmount();
  expect(listener).toBeUndefined();
});

it("applies workbench commands to the session that sent them", async () => {
  const wrapper = await mountListener();

  listener?.({
    type: "workbench-command",
    sessionId: "session-2",
    toolCallId: "call-2",
    command: {
      kind: "arrange",
      top: "artifacts",
      bottom: "preview",
      split: 30,
    },
  });

  expect(useWorkbenchStore().layoutFor("session-2")).toMatchObject({
    open: true,
    top: "artifacts",
    bottom: "preview",
    split: 30,
  });
  wrapper.unmount();
});

it("keeps a presented file's line targets and drops malformed ones", async () => {
  const wrapper = await mountListener();
  const target = { source: "presented" as const, path: "/tmp/notes.ts" };

  listener?.({
    type: "present-file",
    projectId: "p1",
    sessionId: "session-1",
    toolCallId: "call-1",
    path: target.path,
    target,
    reveal: {
      line: 12,
      highlights: [
        { start: 12, end: 14 },
        { start: 9, end: 3 },
      ],
    },
  });
  listener?.({
    type: "present-file",
    projectId: "p1",
    sessionId: "session-2",
    toolCallId: "call-2",
    path: target.path,
    target,
    reveal: { line: 0, highlights: [] },
  });

  expect(useWorkbenchStore().layoutFor("session-1").preview).toEqual({
    target,
    toolCallId: "call-1",
    path: target.path,
    reveal: { line: 12, highlights: [{ start: 12, end: 14 }] },
  });
  expect(useWorkbenchStore().layoutFor("session-2").preview).toEqual({
    target,
    toolCallId: "call-2",
    path: target.path,
  });
  wrapper.unmount();
});

it("opens a guide only over the conversation on screen", async () => {
  const wrapper = await mountListener();
  const help = useHelpStore();

  listener?.({
    type: "open-guide",
    sessionId: "background",
    toolCallId: "call-guide-1",
    topic: "models",
  });
  expect(help.topicId).toBeNull();

  // With no session open, the draft's key is the one on screen.
  listener?.({
    type: "open-guide",
    sessionId: "draft",
    toolCallId: "call-guide-2",
    topic: "context-window",
    step: 2,
  });
  expect(help.topicId).toBe("context-window");
  expect(help.step).toBe(2);
  wrapper.unmount();
});

it("returns the requested conversation's current user layout and visibility", async () => {
  const wrapper = await mountListener();
  const workbench = useWorkbenchStore();
  workbench.setOpen(true);
  workbench.showPanel("top", "files");
  workbench.setSplit(65);
  workbench.setDisplayedOpen(true);
  listener?.({
    type: "workbench-state-request",
    sessionId: "draft",
    requestId: "active-read",
  });
  expect(window.pine.respondWorkbenchState).toHaveBeenLastCalledWith({
    requestId: "active-read",
    state: {
      open: true,
      visible: true,
      top: "files",
      bottom: "preview",
      split: 65,
      width: "standard",
    },
  });
  workbench.apply("background", {
    kind: "arrange",
    top: "tasks",
    bottom: null,
    width: "wide",
  });
  listener?.({
    type: "workbench-state-request",
    sessionId: "background",
    requestId: "background-read",
  });
  expect(window.pine.respondWorkbenchState).toHaveBeenLastCalledWith({
    requestId: "background-read",
    state: {
      open: true,
      visible: false,
      top: "tasks",
      bottom: null,
      split: 65,
      width: "wide",
    },
  });
  wrapper.unmount();
});

it("opens a full preview tab behind the active one and flashes it", async () => {
  const tabs = useContentTabsStore();
  tabs.setDraftProject("session-1", "p1");
  tabs.bindSession("session-1", {
    id: "foreground",
    createdAt: "",
    updatedAt: "",
    messageCount: 1,
  });
  const wrapper = await mountListener();
  const reveal = { line: 3, highlights: [{ start: 3, end: 4 }] };
  const event = {
    type: "present-file",
    projectId: "p1",
    sessionId: "foreground",
    toolCallId: "full-call",
    path: "/tmp/report.md",
    target: { source: "presented", path: "/tmp/report.md" },
    display: "fullscreen",
    reveal,
  };
  listener?.(event);
  await flushPromises();
  const tab = tabs.tabs.find((candidate) => candidate.kind === "file");
  expect(tab).toMatchObject({
    source: "presented",
    path: "/tmp/report.md",
    projectId: "p1",
    reveal,
  });
  expect(wrapper.vm.$router.currentRoute.value.query.tab).not.toBe(tab!.id);
  expect(useAttentionFlashStore().isFlashing(tab!.id)).toBe(true);
  expect(useWorkbenchStore().layoutFor("foreground").open).toBe(false);
  listener?.(event);
  await flushPromises();
  expect(
    tabs.tabs.filter((candidate) => candidate.kind === "file"),
  ).toHaveLength(1);
  expect(tabs.presentedTargetFor("full-call")).toEqual(event.target);
  wrapper.unmount();
});

it("prepares a background full preview without replacing the active conversation or sidebar", async () => {
  const tabs = useContentTabsStore();
  tabs.setDraftProject("session-1", "p1");
  tabs.bindSession("session-1", {
    id: "foreground",
    createdAt: "",
    updatedAt: "",
    messageCount: 1,
  });
  const wrapper = await mountListener();
  const before = { ...useWorkbenchStore().activeLayout };
  listener?.({
    type: "present-file",
    projectId: "p2",
    sessionId: "background",
    toolCallId: "background-call",
    path: "/tmp/background.pdf",
    target: { source: "presented", path: "/tmp/background.pdf" },
    display: "fullscreen",
  });
  await flushPromises();
  expect(tabs.tabs).toContainEqual(
    expect.objectContaining({
      kind: "file",
      projectId: "p2",
      path: "/tmp/background.pdf",
    }),
  );
  expect(tabs.fallbackActiveTabId).toBe("session-1");
  expect(wrapper.vm.$router.currentRoute.value.query.tab).toBeUndefined();
  expect(useWorkbenchStore().activeLayout).toEqual(before);
  wrapper.unmount();
});

/** What the computer sends a browser each time it connects. */
function snapshotOf(...events: unknown[]): WebSessionSnapshot[] {
  return [
    {
      sessionId: "session-1",
      projectId: "p1",
      events: events as WebSessionSnapshot["events"],
    },
  ];
}

const presentReport = {
  type: "present-file",
  projectId: "p1",
  sessionId: "session-1",
  toolCallId: "call-report",
  path: "report.md",
  target: {
    source: "project",
    projectId: "p1",
    folderId: "f1",
    relativePath: "report.md",
  },
  display: "fullscreen",
};
const openWorkbench = {
  type: "workbench-command",
  sessionId: "session-1",
  toolCallId: "call-open",
  command: { kind: "arrange", top: "artifacts", bottom: null },
};

function fileTabs() {
  return useContentTabsStore().tabs.filter((tab) => tab.kind === "file");
}

it("leaves a closed file tab and workbench closed when a browser reconnects", async () => {
  let wrapper = await mountListener();
  snapshot?.([]);
  listener?.(presentReport);
  listener?.(openWorkbench);
  expect(fileTabs()).toHaveLength(1);
  expect(useWorkbenchStore().layoutFor("session-1").open).toBe(true);

  const tabs = useContentTabsStore();
  tabs.close(fileTabs()[0].id, "session-1");
  useWorkbenchStore().apply("session-1", { kind: "close" });

  // The same page reconnects, then the page is loaded again.
  const replay = snapshotOf(presentReport, openWorkbench);
  snapshot?.(replay);
  expect(fileTabs()).toHaveLength(0);
  expect(useWorkbenchStore().layoutFor("session-1").open).toBe(false);

  wrapper.unmount();
  setActivePinia(createPinia());
  wrapper = await mountListener();
  snapshot?.(replay);
  expect(fileTabs()).toHaveLength(0);
  expect(useWorkbenchStore().layoutFor("session-1").open).toBe(false);
  // The transcript's marker can still open the file.
  expect(useContentTabsStore().presentedTargetFor("call-report")).toEqual(
    presentReport.target,
  );
  wrapper.unmount();
});

it("opens what was presented while a browser was disconnected", async () => {
  const wrapper = await mountListener();
  snapshot?.([]);
  snapshot?.(snapshotOf(presentReport));
  expect(fileTabs()).toHaveLength(1);
  wrapper.unmount();
});

it("brings back a presented file's tab that was open before a browser reload", async () => {
  const presentOutside = {
    ...presentReport,
    target: { source: "presented", path: "/tmp/report.md" },
  };
  let wrapper = await mountListener();
  snapshot?.([]);
  listener?.(presentOutside);
  expect(fileTabs()).toHaveLength(1);

  wrapper.unmount();
  setActivePinia(createPinia());
  wrapper = await mountListener();
  expect(fileTabs()).toHaveLength(0);
  snapshot?.(snapshotOf(presentOutside));
  expect(fileTabs()).toHaveLength(1);
  wrapper.unmount();
});

it("opens no tab for a file of a session another window uses", async () => {
  const wrapper = await mountListener();
  const contentTabs = useContentTabsStore();
  const target = { source: "presented" as const, path: "/tmp/other.pdf" };
  const event = {
    type: "present-file",
    projectId: "p1",
    sessionId: "session-1",
    toolCallId: "call-other",
    path: target.path,
    target,
    display: "fullscreen",
    otherWindow: true,
  };
  const fileTabs = () => contentTabs.tabs.filter((tab) => tab.kind === "file");

  listener?.(event);
  expect(fileTabs()).toHaveLength(0);
  // Its marker in the transcript still opens it.
  expect(contentTabs.presentedTargetFor("call-other")).toEqual(target);

  contentTabs.openSession(
    { id: "session-1", createdAt: "c", updatedAt: "u", messageCount: 1 },
    "p1",
  );
  listener?.(event);
  expect(fileTabs()).toHaveLength(1);
  wrapper.unmount();
});

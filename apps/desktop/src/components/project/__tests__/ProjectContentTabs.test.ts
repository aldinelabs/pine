import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { computed, nextTick, onUnmounted, shallowRef } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import {
  WINDOW_TAB_CLOSE_HANDLER_KEY,
  type WindowTabCloseHandler,
} from "@/composables/useWindowTabShortcuts";
import type { PineSessionSummary } from "@/shared/sessions";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";
import { useContentTabsStore } from "@/stores/contentTabs";
import { DRAFT_WORKBENCH_KEY, useWorkbenchStore } from "@/stores/workbench";
import { useAttentionFlashStore } from "@/stores/attentionFlash";
import {
  CONTENT_TAB_DRAG_TYPE,
  FILE_TAB_DRAG_TYPE,
} from "@/lib/contentTabDrag";
import { PROJECT_ENTRY_DRAG_TYPE } from "@/lib/projectFileDrag";
import { SESSION_DRAG_TYPE } from "@/lib/sessionDrag";
import ProjectContentTabs from "../ProjectContentTabs.vue";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "@/shared/projects";

const sidebar = vi.hoisted(() => ({
  state: "expanded",
  isMobile: false,
}));
const sessionView = vi.hoisted(() => ({ mounts: 0, unmounts: 0 }));
enableAutoUnmount(afterEach);

/** Session-event listeners the mounted tabs registered, for driving events. */
let sessionEventListeners: ((event: unknown) => void)[] = [];

vi.mock("@/components/ui/sidebar", () => ({
  useSidebar: () => ({
    state: computed(() => sidebar.state),
    isMobile: computed(() => sidebar.isMobile),
  }),
}));

vi.mock("../ProjectSessionView.vue", () => ({
  default: {
    props: ["tabId"],
    setup() {
      sessionView.mounts += 1;
      onUnmounted(() => {
        sessionView.unmounts += 1;
      });
    },
    template:
      '<div :data-session-view="tabId"><textarea /><div data-scroll /></div>',
  },
}));

vi.mock("../DeviceConversationView.vue", () => ({
  default: {
    props: ["tab", "active"],
    template:
      '<iframe :data-device-view="tab.sessionId" :data-active="active" />',
  },
}));

async function mountTabs(withFile = false) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }],
  });
  await router.push({ path: "/", query: { tab: "session-1" } });
  await router.isReady();
  sessionView.mounts = 0;
  sessionView.unmounts = 0;
  sessionEventListeners = [];
  const closeTabHandler = shallowRef<WindowTabCloseHandler | null>(null);
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getAppVersion: vi.fn().mockResolvedValue("0.1.0"),
      exportSession: vi.fn().mockResolvedValue({
        path: "/tmp/First prompt.md",
        saved: true,
      }),
      onSessionEvent: vi.fn().mockImplementation((listener) => {
        sessionEventListeners.push(listener);
        return () => undefined;
      }),
      openExternalUrl: vi.fn().mockResolvedValue(undefined),
      readProjectFilePreview: vi.fn().mockResolvedValue({
        kind: "text",
        text: "const n = 1;",
        size: 12,
        modifiedAt: "2026-09-04T12:00:00Z",
        encoding: "UTF-8",
      }),
      loadSessionMessages: vi.fn().mockResolvedValue({
        hasMore: false,
        messages: [],
      }),
      openProject: vi.fn(({ id }: { id: string }) =>
        Promise.resolve({ project: { id } }),
      ),
      resumeSession: vi.fn(({ sessionId }) =>
        Promise.resolve({
          session: sessionId === firstSession.id ? firstSession : secondSession,
        }),
      ),
    },
  });
  const file = withFile
    ? useContentTabsStore().openFile({
        projectId: "p1",
        folderId: "f1",
        relativePath: "example.ts",
      })
    : null;
  const wrapper = mount(ProjectContentTabs, {
    attachTo: document.body,
    global: {
      plugins: [pinia, router, createAppI18n("en-US")],
      provide: {
        [WINDOW_TAB_CLOSE_HANDLER_KEY as symbol]: closeTabHandler,
      },
    },
  });
  return { router, wrapper, file, closeTabHandler };
}

const firstSession: PineSessionSummary = {
  createdAt: "2026-08-25T00:00:00.000Z",
  id: "019cfe51-7166-79b9-a5b9-c652fcca9eab",
  messageCount: 2,
  preview: "First prompt",
  updatedAt: "2026-08-25T00:01:00.000Z",
};

const secondSession: PineSessionSummary = {
  ...firstSession,
  id: "019cfe51-7166-79b9-a5b9-c652fcca9eac",
  preview: "Second prompt",
};

describe("ProjectContentTabs", () => {
  it("retains connected session and file scrollports and drafts across activation and reorder", async () => {
    const { wrapper, router, file } = await mountTabs(true);
    const store = useContentTabsStore();
    const first = wrapper.get<HTMLElement>(
      '[data-session-view="session-1"] [data-scroll]',
    ).element;
    first.scrollTop = 310;
    await wrapper
      .get('[data-session-view="session-1"] textarea')
      .setValue("draft one");
    const second = store.createSessionTab({ reuseDraft: false });
    await router.push({ query: { tab: second.id } });
    await flushPromises();
    const secondScroll = wrapper.get<HTMLElement>(
      `[data-session-view="${second.id}"] [data-scroll]`,
    ).element;
    secondScroll.scrollTop = 640;

    await router.push({ query: { tab: file!.id } });
    await flushPromises();
    const fileScroll = wrapper.get<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    ).element;
    fileScroll.scrollTop = 480;
    fileScroll.scrollLeft = 120;
    await router.push({ query: { tab: "session-1" } });
    await flushPromises();
    store.moveTab("session-1", file!.id, "after");
    await nextTick();
    expect(first.isConnected).toBe(true);
    expect(secondScroll.isConnected).toBe(true);
    expect(fileScroll.isConnected).toBe(true);
    expect(first.scrollTop).toBe(310);
    expect(
      wrapper.get<HTMLTextAreaElement>(
        '[data-session-view="session-1"] textarea',
      ).element.value,
    ).toBe("draft one");
    expect(
      wrapper.findAll('[role="tabpanel"]:not([aria-hidden])'),
    ).toHaveLength(1);

    await router.push({ query: { tab: second.id } });
    await flushPromises();
    expect(secondScroll.scrollTop).toBe(640);
    await router.push({ query: { tab: file!.id } });
    await flushPromises();
    expect(fileScroll.scrollTop).toBe(480);
    expect(fileScroll.scrollLeft).toBe(120);
    expect(window.pine.readProjectFilePreview).toHaveBeenCalledTimes(1);
  });

  it("reorders dragged tabs without switching selection and marks files for attachment drops", async () => {
    const { router, wrapper, file } = await mountTabs(true);
    const data = new Map<string, string>();
    const transfer = {
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? "",
      effectAllowed: "none",
      dropEffect: "none",
    };
    const source = wrapper.get(`[data-tab-id="${file!.id}"]`);
    const target = wrapper.get('[data-tab-id="session-1"]');
    vi.spyOn(target.element, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 160, 32),
    );
    await source.trigger("dragstart", { dataTransfer: transfer });
    expect(data.get(CONTENT_TAB_DRAG_TYPE)).toBe(file!.id);
    expect(data.get(FILE_TAB_DRAG_TYPE)).toBe(file!.id);
    expect(transfer.effectAllowed).toBe("copyMove");
    await target.trigger("dragover", { dataTransfer: transfer, clientX: 10 });
    await target.trigger("drop", { dataTransfer: transfer });
    await flushPromises();
    expect(useContentTabsStore().tabs.map((tab) => tab.id)).toEqual([
      file!.id,
      "session-1",
    ]);
    expect(router.currentRoute.value.query.tab).toBe("session-1");
    wrapper.unmount();
  });

  it("attaches files dropped on a session tab and switches to it", async () => {
    const { router, wrapper, file } = await mountTabs(true);
    await router.push({ path: "/", query: { tab: file!.id } });
    await flushPromises();
    const session = useContentTabsStore().tabs.find(
      (tab) => tab.id === "session-1",
    )!;
    const entry = {
      projectId: session.projectId,
      folderId: "f1",
      relativePath: "notes.md",
    };
    const attachment = {
      extension: "md",
      kind: "file" as const,
      modifiedAt: "2026-10-05T00:00:00Z",
      name: "notes.md",
      path: "/project/notes.md",
      size: 4,
    };
    const inspect = vi.fn().mockResolvedValue({ attachments: [attachment] });
    Object.assign(window.pine, { inspectProjectAttachments: inspect });
    const transfer = {
      types: [PROJECT_ENTRY_DRAG_TYPE],
      getData: () => JSON.stringify([entry]),
      dropEffect: "none",
    };
    const fileTab = wrapper.get(`[data-tab-id="${file!.id}"]`);
    const sessionTab = wrapper.get('[data-tab-id="session-1"]');

    await fileTab.trigger("dragover", { dataTransfer: transfer });
    expect(fileTab.attributes("data-attachment-drop")).toBeUndefined();
    await sessionTab.trigger("dragover", { dataTransfer: transfer });
    expect(sessionTab.attributes("data-attachment-drop")).toBe("true");
    expect(transfer.dropEffect).toBe("copy");
    await sessionTab.trigger("drop", { dataTransfer: transfer });
    await flushPromises();

    expect(sessionTab.attributes("data-attachment-drop")).toBeUndefined();
    expect(inspect).toHaveBeenCalledWith([entry]);
    expect(useContentTabsStore().attachmentsFor("session-1")).toEqual([
      attachment,
    ]);
    expect(router.currentRoute.value.query.tab).toBe("session-1");
    wrapper.unmount();
  });

  it("shimmers the title of a running session tab only", async () => {
    const { wrapper } = await mountTabs();
    const contentTabs = useContentTabsStore();
    contentTabs.bindSession("session-1", firstSession);
    await flushPromises();
    const title = () =>
      wrapper.get('[data-tab-id="session-1"] [data-slot="session-title"]');
    expect(title().classes()).not.toContain("shimmer");

    useSessionStore().stateFor(firstSession.id).isRunning = true;
    await nextTick();
    expect(title().classes()).toContain("shimmer");
    expect(title().attributes("data-running")).toBe("true");
    expect(
      wrapper
        .find('[data-tab-id="session-1"] [data-slot="session-running-dot"]')
        .exists(),
    ).toBe(true);

    useSessionStore().stateFor(firstSession.id).isRunning = false;
    await nextTick();
    expect(title().classes()).not.toContain("shimmer");
    wrapper.unmount();
  });

  it("sizes tabs to their titles and lets only inactive tabs shrink", async () => {
    const { wrapper } = await mountTabs(true);
    const tabs = wrapper.findAll('[data-slot="project-content-tab"]');
    expect(tabs).toHaveLength(2);
    const active = tabs.find((tab) =>
      tab.find('[aria-selected="true"]').exists(),
    );
    const inactive = tabs.find((tab) => tab !== active);
    for (const tab of tabs) {
      expect(tab.classes()).toContain("min-w-36");
      expect(tab.classes()).not.toContain("w-40");
    }
    expect(active?.classes()).toEqual(
      expect.arrayContaining(["max-w-80", "shrink-0"]),
    );
    expect(inactive?.classes()).toEqual(
      expect.arrayContaining(["max-w-60", "shrink"]),
    );
    // The inactive title may shrink to nothing; the active one keeps its width.
    expect(
      active?.get('[data-slot="project-content-tab-title"]').classes(),
    ).toContain("grid-cols-[auto]");
    expect(
      inactive?.get('[data-slot="project-content-tab-title"]').classes(),
    ).toContain("grid-cols-[minmax(0,auto)]");
    // The item row shrinks with the list instead of forcing it to scroll.
    expect(
      wrapper.get('[data-slot="project-content-tab-items"]').classes(),
    ).not.toContain("min-w-max");
    wrapper.unmount();
  });

  it("fades a title only while it overflows and keeps hover from reflowing it", async () => {
    const observers: {
      callback: ResizeObserverCallback;
      targets: Set<Element>;
    }[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        targets = new Set<Element>();
        constructor(callback: ResizeObserverCallback) {
          observers.push({ callback, targets: this.targets });
        }
        observe(target: Element) {
          this.targets.add(target);
        }
        unobserve(target: Element) {
          this.targets.delete(target);
        }
        disconnect() {
          this.targets.clear();
        }
      },
    );
    try {
      const { wrapper } = await mountTabs();
      const tab = wrapper.get('[data-slot="project-content-tab"]');
      const title = tab.get('[data-slot="session-title"]');
      const clip = title.element.parentElement as HTMLElement;
      expect(title.classes()).not.toContain("truncate");
      expect(tab.get('[role="tab"]').classes().join(" ")).not.toMatch(/pr-10/);

      const observer = observers.find((item) => item.targets.has(clip));
      expect(observer?.targets.has(title.element)).toBe(true);
      let scrollWidth = 200;
      Object.defineProperties(clip, {
        clientWidth: { value: 120 },
        scrollWidth: { get: () => scrollWidth },
      });
      const resize = (target: Element) =>
        observer?.callback(
          [{ target } as ResizeObserverEntry],
          {} as ResizeObserver,
        );

      resize(title.element);
      expect(clip.hasAttribute("data-overflow")).toBe(true);
      scrollWidth = 120;
      resize(clip);
      expect(clip.hasAttribute("data-overflow")).toBe(false);

      wrapper.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows a sub-session tab with its own icon", async () => {
    const { wrapper } = await mountTabs();
    const tabs = useContentTabsStore();
    tabs.bindSession("session-1", firstSession);
    const projectId = tabs.tabs.find(
      (tab) => tab.id === "session-1",
    )!.projectId;
    const tabIcon = () =>
      wrapper.get('[data-tab-id="session-1"] svg').classes().join(" ");
    await flushPromises();
    expect(tabIcon()).toContain("lucide-message-square-text");

    useProjectStore().projects = [
      {
        id: projectId,
        name: "Project",
        defaultFolderId: "f1",
        folders: [],
        sessionGroups: [],
        sessionParents: { [firstSession.id]: secondSession.id },
      } as unknown as PineProject,
    ];
    await flushPromises();
    expect(tabIcon()).toContain("lucide-messages-square");
    wrapper.unmount();
  });

  it("marks bound session tabs for conversation attachment drops", async () => {
    const { wrapper } = await mountTabs();
    useContentTabsStore().bindSession("session-1", firstSession);
    await flushPromises();
    const data = new Map<string, string>();
    const transfer = {
      setData: (type: string, value: string) => data.set(type, value),
      effectAllowed: "none",
    };

    await wrapper
      .get('[data-tab-id="session-1"]')
      .trigger("dragstart", { dataTransfer: transfer });

    expect(data.get(SESSION_DRAG_TYPE)).toBe(firstSession.id);
    expect(transfer.effectAllowed).toBe("copyMove");
    wrapper.unmount();
  });

  it("keeps the tab titlebar draggable while making the complete tab strip scrollable", async () => {
    const { wrapper } = await mountTabs(true);

    expect(
      wrapper.get('[data-slot="project-content-tabs-titlebar"]').classes(),
    ).toContain("window-drag");
    expect(
      wrapper.get('[data-slot="project-content-tabs-titlebar"]').classes(),
    ).not.toContain("pointer-events-none");
    expect(
      wrapper.get('[data-slot="project-content-tab-items"]').classes(),
    ).toContain("window-no-drag");
    expect(
      wrapper.get('[data-slot="project-content-tab"]').classes(),
    ).toContain("window-no-drag");
    expect(
      wrapper.get('[data-slot="project-content-tab-drag-space"]').classes(),
    ).toContain("window-drag");
    expect(wrapper.get(".project-content-tab-separator").classes()).toContain(
      "window-no-drag",
    );

    wrapper.unmount();
  });

  it("moves tab actions to the edge while the workbench is open", async () => {
    const { wrapper } = await mountTabs();
    const workbench = useWorkbenchStore();
    const titlebar = () =>
      wrapper.get('[data-slot="project-content-tabs-titlebar"]').classes();
    const reserved =
      "pr-[calc(var(--window-titlebar-controls-width)+var(--window-titlebar-trailing-actions-width))]";

    expect(titlebar()).toContain(reserved);

    workbench.setDisplayedOpen(true);
    await nextTick();
    expect(titlebar()).not.toContain(reserved);
    expect(titlebar()).toContain("pr-3");

    // A closing workbench already makes room for the controls riding the
    // shrinking window edge.
    workbench.setClosing(true);
    await nextTick();
    expect(titlebar()).toContain(reserved);
    wrapper.unmount();
  });

  it("closes the trailing gap the workbench toggle leaves with no tab open", async () => {
    const { wrapper } = await mountTabs();
    const workbench = useWorkbenchStore();
    const titlebar = () =>
      wrapper.get('[data-slot="project-content-tabs-titlebar"]').classes();
    const withToggle =
      "pr-[calc(var(--window-titlebar-controls-width)+var(--window-titlebar-trailing-actions-width))]";
    const withoutToggle =
      "pr-[calc(var(--window-titlebar-controls-width)+var(--window-titlebar-trailing-end-width))]";

    workbench.setFrontSession(null);
    await nextTick();
    expect(titlebar()).toContain(withoutToggle);
    expect(titlebar()).not.toContain(withToggle);

    workbench.setFrontSession(DRAFT_WORKBENCH_KEY);
    await nextTick();
    expect(titlebar()).toContain(withToggle);
    expect(titlebar()).not.toContain(withoutToggle);
    wrapper.unmount();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps separate file previews cached when switching between tabs", async () => {
    const { router, wrapper, file } = await mountTabs(true);
    const store = useContentTabsStore();
    const second = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "second.txt",
    });
    await router.push({ query: { tab: file!.id } });
    await flushPromises();
    expect(
      wrapper
        .get('[role="tabpanel"]:not([aria-hidden]) section')
        .attributes("aria-label"),
    ).toBe("example.ts");
    await router.push({ query: { tab: second.id } });
    await flushPromises();
    expect(
      wrapper
        .get('[role="tabpanel"]:not([aria-hidden]) section')
        .attributes("aria-label"),
    ).toBe("second.txt");
    await router.push({ query: { tab: file!.id } });
    await flushPromises();
    expect(window.pine.readProjectFilePreview).toHaveBeenCalledTimes(2);
    await wrapper.get('button[aria-label="Close example.ts"]').trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.tab).toBe(second.id);
    expect(
      wrapper
        .get('[role="tabpanel"]:not([aria-hidden]) section')
        .attributes("aria-label"),
    ).toBe("second.txt");
    wrapper.unmount();
  });

  it.each([
    { name: "right-clipped", left: 500, target: 520 },
    { name: "left-clipped", left: 20, target: 40 },
    { name: "visible", left: 120, target: null },
  ])("reveals a $name tab on route activation", async ({ left, target }) => {
    const { router, wrapper, file } = await mountTabs(true);
    const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
    const button = wrapper.get<HTMLButtonElement>(
      `#project-content-tab-${file!.id}`,
    ).element;
    Object.defineProperties(viewport, {
      clientWidth: { value: 320 },
      scrollWidth: { value: 1000 },
      scrollLeft: { value: 200, writable: true },
    });
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
      new DOMRect(100, 0, 320, 40),
    );
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue(
      new DOMRect(left, 0, 160, 32),
    );
    const scroll = vi.spyOn(viewport, "scrollTo").mockImplementation(() => {});

    await router.push({ query: { tab: file!.id } });
    await flushPromises();

    if (target === null) {
      expect(scroll).not.toHaveBeenCalled();
    } else {
      expect(scroll).toHaveBeenCalledExactlyOnceWith({
        left: target,
        behavior: "smooth",
      });
    }
    wrapper.unmount();
  });

  it("keeps the selected tab in its place when a sidebar resizes the tab list", async () => {
    const callbacks: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: ResizeObserverCallback) {
          callbacks.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      const { wrapper } = await mountTabs(true);
      const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
      const selected = wrapper.get<HTMLButtonElement>(
        '[role="tab"][aria-selected="true"]',
      ).element;
      let left = 100;
      let right = 420;
      Object.defineProperties(viewport, {
        clientWidth: { get: () => right - left },
        scrollWidth: { value: 1000 },
        scrollLeft: { value: 200, writable: true },
      });
      vi.spyOn(viewport, "getBoundingClientRect").mockImplementation(
        () => new DOMRect(left, 0, right - left, 40),
      );
      // The selected tab sits 400px into the list and is 80px wide.
      vi.spyOn(selected, "getBoundingClientRect").mockImplementation(
        () => new DOMRect(left + 400 - viewport.scrollLeft, 0, 80, 40),
      );
      vi.spyOn(viewport, "scrollTo").mockImplementation(
        (options: number | ScrollToOptions) => {
          if (typeof options === "object")
            viewport.scrollLeft = options.left ?? 0;
        },
      );
      const resize = () =>
        callbacks.forEach((callback) => callback([], {} as ResizeObserver));
      resize();

      // Its center sits three quarters across the visible strip, and stays
      // there whichever sidebar narrows the list.
      right = 360;
      resize();
      expect(viewport.scrollLeft).toBe(245);
      left = 160;
      resize();
      expect(viewport.scrollLeft).toBe(290);
      left = 100;
      right = 420;
      resize();
      expect(viewport.scrollLeft).toBe(200);

      // A tab that would not fit whole at that place stays whole.
      left = 300;
      resize();
      expect(viewport.scrollLeft).toBe(360);
      wrapper.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("reveals a tab the agent opened behind the current one", async () => {
    const { wrapper, file } = await mountTabs(true);
    const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
    const button = wrapper.get<HTMLButtonElement>(
      `#project-content-tab-${file!.id}`,
    ).element;
    Object.defineProperties(viewport, {
      clientWidth: { value: 320 },
      scrollWidth: { value: 1000 },
      scrollLeft: { value: 200, writable: true },
    });
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
      new DOMRect(100, 0, 320, 40),
    );
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue(
      new DOMRect(500, 0, 160, 32),
    );
    const scroll = vi.spyOn(viewport, "scrollTo").mockImplementation(() => {});

    useAttentionFlashStore().flash(file!.id);
    await flushPromises();

    expect(scroll).toHaveBeenCalledExactlyOnceWith({
      left: 520,
      behavior: "smooth",
    });
    wrapper.unmount();
  });

  it("reveals keyboard-selected tabs without focus scrolling and respects reduced motion", async () => {
    const { wrapper, file } = await mountTabs(true);
    const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
    const button = wrapper.get<HTMLButtonElement>(
      `#project-content-tab-${file!.id}`,
    ).element;
    Object.defineProperties(viewport, {
      clientWidth: { value: 200 },
      scrollWidth: { value: 400 },
    });
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 40),
    );
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue(
      new DOMRect(240, 0, 160, 32),
    );
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);
    const scroll = vi.spyOn(viewport, "scrollTo").mockImplementation(() => {});
    const focus = vi.spyOn(button, "focus");

    await wrapper.get('[role="tab"]').trigger("keydown", { key: "End" });
    await flushPromises();

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(scroll).toHaveBeenCalledExactlyOnceWith({
      left: 200,
      behavior: "instant",
    });
    wrapper.unmount();
  });

  it("clears the tab list fade after closing a tab removes overflow", async () => {
    const { wrapper } = await mountTabs();
    const tabsStore = useContentTabsStore();
    const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
    let scrollOffset = 0;
    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: 300 },
      scrollWidth: {
        configurable: true,
        get: () =>
          wrapper.findAll('[data-slot="project-content-tab"]').length * 160,
      },
      scrollLeft: {
        configurable: true,
        get: () =>
          Math.min(scrollOffset, Math.max(0, viewport.scrollWidth - 300)),
        set: (value: number) => {
          scrollOffset = value;
        },
      },
    });

    const secondTab = tabsStore.createSessionTab({ reuseDraft: false });
    await nextTick();
    await flushPromises();
    expect(viewport.classList.contains("scroll-fade-none")).toBe(false);
    viewport.scrollLeft = 20;
    const firstTab = wrapper.get<HTMLElement>(
      '[data-tab-id="session-1"]',
    ).element;
    vi.spyOn(firstTab, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(100 - viewport.scrollLeft, 0, 160, 32),
    );
    const animate = vi.fn();
    firstTab.animate = animate;

    await wrapper
      .get(
        `[data-tab-id="${secondTab.id}"] button[aria-label="Close New session"]`,
      )
      .trigger("click");
    await flushPromises();
    expect(viewport.classList.contains("scroll-fade-none")).toBe(true);
    expect(animate).toHaveBeenCalledWith(
      [{ transform: "translateX(-20px)" }, { transform: "translateX(0)" }],
      expect.objectContaining({ duration: 320 }),
    );
    wrapper.unmount();
  });

  it("animates surviving tabs when the last tab closes and overflow remains", async () => {
    const { wrapper } = await mountTabs();
    const tabsStore = useContentTabsStore();
    const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
    let scrollOffset = 240;
    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: 200 },
      scrollWidth: {
        configurable: true,
        get: () =>
          wrapper.findAll('[data-slot="project-content-tab"]').length * 160,
      },
      scrollLeft: {
        configurable: true,
        get: () =>
          Math.min(scrollOffset, Math.max(0, viewport.scrollWidth - 200)),
        set: (value: number) => {
          scrollOffset = value;
        },
      },
    });
    tabsStore.createSessionTab({ reuseDraft: false });
    const lastTab = tabsStore.createSessionTab({ reuseDraft: false });
    await flushPromises();
    const firstTab = wrapper.get<HTMLElement>(
      '[data-tab-id="session-1"]',
    ).element;
    vi.spyOn(firstTab, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(100 - viewport.scrollLeft, 0, 160, 32),
    );
    const animate = vi.fn();
    firstTab.animate = animate;

    await wrapper
      .get(
        `[data-tab-id="${lastTab.id}"] button[aria-label="Close New session"]`,
      )
      .trigger("click");
    await flushPromises();

    expect(viewport.scrollWidth).toBe(320);
    expect(animate).toHaveBeenCalledWith(
      [{ transform: "translateX(-120px)" }, { transform: "translateX(0)" }],
      expect.objectContaining({ duration: 320 }),
    );
    wrapper.unmount();
  });

  it("animates tabs closed through the window shortcut handler", async () => {
    const { wrapper, closeTabHandler } = await mountTabs();
    const tabsStore = useContentTabsStore();
    const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
    let scrollOffset = 20;
    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: 300 },
      scrollWidth: {
        configurable: true,
        get: () =>
          wrapper.findAll('[data-slot="project-content-tab"]').length * 160,
      },
      scrollLeft: {
        configurable: true,
        get: () =>
          Math.min(scrollOffset, Math.max(0, viewport.scrollWidth - 300)),
        set: (value: number) => {
          scrollOffset = value;
        },
      },
    });

    const secondTab = tabsStore.createSessionTab({ reuseDraft: false });
    await flushPromises();
    const firstTab = wrapper.get<HTMLElement>(
      '[data-tab-id="session-1"]',
    ).element;
    vi.spyOn(firstTab, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(100 - viewport.scrollLeft, 0, 160, 32),
    );
    const animate = vi.fn();
    firstTab.animate = animate;

    closeTabHandler.value?.(secondTab.id);
    await flushPromises();

    expect(animate).toHaveBeenCalledWith(
      [{ transform: "translateX(-20px)" }, { transform: "translateX(0)" }],
      expect.objectContaining({ duration: 320 }),
    );
    wrapper.unmount();
  });

  it("animates tabs closed when navigation mutates the tab store outside clicks", async () => {
    const { wrapper } = await mountTabs();
    const tabsStore = useContentTabsStore();
    const viewport = wrapper.get<HTMLDivElement>('[role="tablist"]').element;
    let scrollOffset = 20;
    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: 300 },
      scrollWidth: {
        configurable: true,
        get: () =>
          wrapper.findAll('[data-slot="project-content-tab"]').length * 160,
      },
      scrollLeft: {
        configurable: true,
        get: () =>
          Math.min(scrollOffset, Math.max(0, viewport.scrollWidth - 300)),
        set: (value: number) => {
          scrollOffset = value;
        },
      },
    });

    const secondTab = tabsStore.createSessionTab({ reuseDraft: false });
    await flushPromises();
    const firstTab = wrapper.get<HTMLElement>(
      '[data-tab-id="session-1"]',
    ).element;
    vi.spyOn(firstTab, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(100 - viewport.scrollLeft, 0, 160, 32),
    );
    const animate = vi.fn();
    firstTab.animate = animate;

    tabsStore.close(secondTab.id, "session-1");
    await flushPromises();

    expect(animate).toHaveBeenCalledWith(
      [{ transform: "translateX(-20px)" }, { transform: "translateX(0)" }],
      expect.objectContaining({ duration: 320 }),
    );
    wrapper.unmount();
  });

  it("binds each session tab to its own session and reuses its view", async () => {
    const { router, wrapper } = await mountTabs();
    const tabsStore = useContentTabsStore();
    tabsStore.bindSession("session-1", firstSession);
    await nextTick();

    await wrapper.get('button[aria-label="Add session tab"]').trigger("click");
    await flushPromises();
    const secondTabId = String(router.currentRoute.value.query.tab);
    tabsStore.bindSession(secondTabId, secondSession);
    await flushPromises();

    const tabLabels = wrapper
      .findAll('[role="tab"]')
      .map((trigger) => trigger.text());
    expect(tabLabels).toContain("First prompt");
    expect(tabLabels).toContain("Second prompt");
    expect(sessionView.mounts).toBe(2);

    await wrapper.findAll('[role="tab"]')[0].trigger("click");
    await flushPromises();
    expect(window.pine.resumeSession).toHaveBeenCalledWith({
      projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
      sessionId: firstSession.id,
    });
    expect(sessionView.mounts).toBe(2);
    wrapper.unmount();
  });

  it("swaps the tab strip for a switcher of every tab on a phone", async () => {
    sidebar.isMobile = true;
    try {
      const { router, wrapper, file } = await mountTabs(true);
      await flushPromises();
      expect(wrapper.find('[role="tablist"]').exists()).toBe(false);
      const trigger = wrapper.get(
        '[data-slot="project-content-tab-switcher-trigger"]',
      );
      expect(trigger.text()).toContain("New session");

      await trigger.trigger("keydown", { key: "Enter" });
      await flushPromises();
      const items = () => [
        ...document.body.querySelectorAll<HTMLElement>(
          '[data-slot="project-content-tab-switcher-item"]',
        ),
      ];
      expect(items().map((item) => item.textContent?.trim())).toEqual([
        "New session",
        "example.ts",
      ]);

      items()[1].querySelector<HTMLElement>('[role="menuitemradio"]')!.click();
      await flushPromises();
      expect(router.currentRoute.value.query.tab).toBe(file!.id);

      await trigger.trigger("keydown", { key: "Enter" });
      await flushPromises();
      items()[0].querySelector<HTMLElement>("button")!.click();
      await flushPromises();
      expect(useContentTabsStore().tabs.map((tab) => tab.id)).toEqual([
        file!.id,
      ]);
    } finally {
      sidebar.isMobile = false;
    }
  });

  it("selects exactly one newly created session tab and switches its panel", async () => {
    const { router, wrapper } = await mountTabs();
    const tabsStore = useContentTabsStore();
    tabsStore.bindSession("session-1", firstSession);
    await nextTick();

    await wrapper.get('button[aria-label="Add session tab"]').trigger("click");
    await flushPromises();

    const selectedTabs = wrapper
      .findAll('[role="tab"]')
      .filter((tab) => tab.attributes("aria-selected") === "true");
    const selectedId = String(router.currentRoute.value.query.tab);
    expect(selectedTabs).toHaveLength(1);
    expect(selectedTabs[0].attributes("id")).toBe(
      `project-content-tab-${selectedId}`,
    );
    expect(selectedId).not.toBe("session-1");
    expect(
      wrapper.get('[role="tabpanel"]:not([aria-hidden])').attributes("id"),
    ).toBe(`project-content-panel-${selectedId}`);
  });

  it("closes directly to the next draft without briefly resuming the first tab", async () => {
    const { router, wrapper } = await mountTabs();
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    await flushPromises();
    const second = store.openSession(
      secondSession,
      TEMPORARY_WORKSPACE_PROJECT_ID,
    );
    await router.push({ query: { tab: second.id } });
    await flushPromises();
    const draft = store.createSessionTab();
    await flushPromises();
    const resume = vi.spyOn(useSessionStore(), "resume");

    await wrapper
      .get('button[aria-label="Close Second prompt"]')
      .trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query.tab).toBe(draft.id);
    expect(resume).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("releases a closed background view and its transcript cache", async () => {
    const { router, wrapper } = await mountTabs();
    const store = useContentTabsStore();
    store.bindSession("session-1", firstSession);
    await flushPromises();
    const second = store.openSession(
      secondSession,
      TEMPORARY_WORKSPACE_PROJECT_ID,
    );
    await router.push({ query: { tab: second.id } });
    await flushPromises();
    const resume = vi.spyOn(useSessionStore(), "resume");
    const loadMessages = vi.mocked(window.pine.loadSessionMessages);
    loadMessages.mockClear();

    await wrapper
      .get('button[aria-label="Close First prompt"]')
      .trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query.tab).toBe(second.id);
    expect(sessionView.unmounts).toBe(1);
    expect(resume).not.toHaveBeenCalled();
    const reopened = store.openSession(
      firstSession,
      TEMPORARY_WORKSPACE_PROJECT_ID,
    );
    await router.push({ query: { tab: reopened.id } });
    await flushPromises();
    expect(loadMessages).toHaveBeenCalledExactlyOnceWith({
      includeOutline: true,
      projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
      sessionId: firstSession.id,
      limit: 50,
    });
    wrapper.unmount();
  });

  it("releases closed views instead of accumulating retained panels", async () => {
    const { wrapper } = await mountTabs();
    for (let index = 0; index < 5; index += 1) {
      await wrapper
        .get('button[aria-label="Close New session"]')
        .trigger("click");
      await flushPromises();
      expect(sessionView.mounts - sessionView.unmounts).toBe(0);
      await wrapper
        .get('button[aria-label="Add session tab"]')
        .trigger("click");
      await flushPromises();
    }
    wrapper.unmount();
  });

  it("shows an empty placeholder after closing the final tab and can open a new one", async () => {
    const { router, wrapper } = await mountTabs();
    await wrapper
      .get('button[aria-label="Close New session"]')
      .trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.tab).toBeUndefined();
    expect(useContentTabsStore().tabs).toEqual([]);
    expect(
      wrapper.find('[role="region"][aria-label="No tabs open"]').exists(),
    ).toBe(true);
    expect(
      wrapper
        .find(
          '[role="region"][aria-label="No tabs open"] [data-slot="empty-tabs-logo"]',
        )
        .exists(),
    ).toBe(true);
    expect(wrapper.find('[data-slot="empty"]').exists()).toBe(false);
    expect(wrapper.find('[role="tabpanel"]').exists()).toBe(false);
    await flushPromises();
    expect(wrapper.find('[data-testid="pine-version"]').exists()).toBe(false);
    await wrapper.get('button[aria-label="Add session tab"]').trigger("click");
    await flushPromises();
    expect(wrapper.find('[role="tabpanel"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("keeps one new-tab button right after the tab list", async () => {
    const { wrapper } = await mountTabs();
    useContentTabsStore().bindSession("session-1", firstSession);
    await flushPromises();
    const buttons = wrapper.findAll('button[aria-label="Add session tab"]');
    expect(buttons).toHaveLength(1);
    const strip = wrapper.get('[data-slot="project-content-tab-strip"]');
    const list = strip.get('[data-slot="project-content-tab-list"]');
    expect(list.element.nextElementSibling).toBe(buttons[0]?.element);
    expect(list.classes()).toContain("flex-initial");

    await buttons[0]?.trigger("click");
    await flushPromises();
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(2);
  });

  it.each([false, true])(
    "adds a fresh tab on every click while keeping existing drafts (mobile: %s)",
    async (isMobile) => {
      sidebar.isMobile = isMobile;
      try {
        const { router, wrapper } = await mountTabs();
        const store = useContentTabsStore();
        store.rememberDraftProject("p2");
        await wrapper
          .get('[data-session-view="session-1"] textarea')
          .setValue("Keep this draft");
        const tabIds = ["session-1"];

        for (let index = 0; index < 2; index += 1) {
          await wrapper
            .get('button[aria-label="Add session tab"]')
            .trigger("click");
          await flushPromises();
          const activeId = String(router.currentRoute.value.query.tab);
          expect(tabIds).not.toContain(activeId);
          tabIds.push(activeId);
          expect(store.tabs.map((tab) => tab.id)).toEqual(tabIds);
          expect(store.tabs.at(-1)).toMatchObject({
            kind: "session",
            state: "draft",
            projectId: "p2",
          });
          expect(store.composerFocusTabId).toBe(activeId);
        }

        expect(
          wrapper.get<HTMLTextAreaElement>(
            '[data-session-view="session-1"] textarea',
          ).element.value,
        ).toBe("Keep this draft");
      } finally {
        sidebar.isMobile = false;
      }
    },
  );

  it.each([
    { isMobile: false, kind: "session" },
    { isMobile: false, kind: "file" },
    { isMobile: true, kind: "session" },
    { isMobile: true, kind: "file" },
  ])(
    "adds a tab without replacing the active $kind preview (mobile: $isMobile)",
    async ({ isMobile, kind }) => {
      sidebar.isMobile = isMobile;
      try {
        const { router, wrapper } = await mountTabs();
        const store = useContentTabsStore();
        const preview =
          kind === "session"
            ? store.openSession(firstSession, "p1", "session-1", {
                preview: true,
              })
            : store.openFile(
                { projectId: "p1", folderId: "f1", relativePath: "example.ts" },
                { preview: true },
              );
        if (kind === "file") store.close("session-1", preview.id);
        await router.push({ query: { tab: preview.id } });
        await flushPromises();

        await wrapper
          .get('button[aria-label="Add session tab"]')
          .trigger("click");
        await flushPromises();

        expect(store.tabs).toHaveLength(2);
        expect(store.tabs[0]).toEqual(preview);
        expect(store.isPreviewTab(preview.id)).toBe(true);
        expect(store.tabs[1]).toMatchObject({
          kind: "session",
          state: "draft",
        });
        expect(router.currentRoute.value.query.tab).toBe(store.tabs[1].id);
      } finally {
        sidebar.isMobile = false;
      }
    },
  );

  it("scrolls the overflowing tab list sideways with a mouse wheel", async () => {
    const { wrapper } = await mountTabs();
    const list = wrapper.get<HTMLElement>(
      '[data-slot="project-content-tab-list"]',
    );
    Object.defineProperty(list.element, "scrollWidth", { value: 800 });
    Object.defineProperty(list.element, "clientWidth", { value: 300 });
    list.element.scrollLeft = 0;

    const wheel = new WheelEvent("wheel", { deltaY: 60, cancelable: true });
    list.element.dispatchEvent(wheel);
    expect(list.element.scrollLeft).toBe(60);
    expect(wheel.defaultPrevented).toBe(true);

    const swipe = new WheelEvent("wheel", {
      deltaX: 40,
      deltaY: 5,
      cancelable: true,
    });
    list.element.dispatchEvent(swipe);
    expect(list.element.scrollLeft).toBe(60);
    expect(swipe.defaultPrevented).toBe(false);
  });

  it("exports the active session from the top-right actions menu", async () => {
    const { wrapper } = await mountTabs();
    const tabsStore = useContentTabsStore();
    tabsStore.bindSession("session-1", firstSession);
    await flushPromises();

    const exportSession = vi.mocked(window.pine.exportSession);
    await wrapper.get('button[aria-label="More actions"]').trigger("click");
    await flushPromises();
    const exportAction = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.includes("Export conversation"));
    expect(exportAction).toBeDefined();
    if (!exportAction) throw new Error("Export action was not rendered.");
    await new DOMWrapper(exportAction).trigger("click");
    await flushPromises();

    expect(exportSession).toHaveBeenCalledWith({
      projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
      sessionId: firstSession.id,
    });
    wrapper.unmount();
  });

  it("falls back to No Project when the last tab closes", async () => {
    const { wrapper } = await mountTabs();
    const store = useContentTabsStore();
    const projectStore = useProjectStore();
    projectStore.setCurrentProject("some-other-project");
    for (const tab of [...store.tabs]) store.close(tab.id, "");
    await flushPromises();

    expect(store.tabs).toHaveLength(0);
    expect(projectStore.currentProjectId).toBe(TEMPORARY_WORKSPACE_PROJECT_ID);
    wrapper.unmount();
  });
});

describe("conversations on other devices", () => {
  const studio = { id: "b", name: "Studio", kind: "desktop" as const };
  const cloud = { id: "c", name: "cloud-1", kind: "cloud" as const };

  it("keep their frames where they are when tabs open, move and close", async () => {
    const { wrapper } = await mountTabs();
    const store = useContentTabsStore();
    const opened = [
      store.openOnDevice(studio, { sessionId: "one", label: "One" }),
      store.openOnDevice(cloud, { sessionId: "two", label: "Two" }),
    ];
    await nextTick();
    for (const { id } of opened) {
      await wrapper.get(`#project-content-tab-${id}`).trigger("click");
      await flushPromises();
    }
    const frames = () =>
      wrapper.findAll("iframe").map(({ element }) => element);
    const before = frames();
    expect(before).toHaveLength(2);
    // A frame that is put in the page again loads again.
    const moved: Node[] = [];
    const observer = new MutationObserver((records) => {
      for (const { addedNodes } of records) moved.push(...addedNodes);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    store.moveTab(opened[1].id, store.tabs[0].id, "before");
    await flushPromises();
    store.moveTab(opened[0].id, opened[1].id, "before");
    store.createSessionTab({ projectId: "p1", reuseDraft: false });
    store.close("session-1", opened[1].id);
    await flushPromises();
    observer.disconnect();
    expect(frames()).toEqual(before);
    for (const frame of before)
      expect(moved.some((node) => node.contains(frame))).toBe(false);
    expect(
      frames().map((frame) => (frame as HTMLElement).dataset.active),
    ).toEqual(["false", "true"]);
  });

  it("leave this device's sessions and workbench alone", async () => {
    const { wrapper } = await mountTabs();
    const store = useContentTabsStore();
    const { id } = store.openOnDevice(studio, { sessionId: "one" });
    await nextTick();
    await wrapper.get(`#project-content-tab-${id}`).trigger("click");
    await flushPromises();
    expect(useWorkbenchStore().isTabless).toBe(true);
    expect(useSessionStore().activeSession).toBeNull();
    expect(wrapper.find('[aria-label="More actions"]').exists()).toBe(false);
  });
});

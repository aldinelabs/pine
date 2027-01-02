import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { SidebarProvider } from "@/components/ui/sidebar";
import SessionHistoryRows from "@/components/project/SessionHistoryRows.vue";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useAutomationsStore } from "@/stores/automations";
import { useHelpStore } from "@/stores/help";
import {
  SESSION_HISTORY_STORAGE_KEY,
  useSessionHistoryStore,
} from "@/stores/sessionHistory";
import { useSessionStore } from "@/stores/session";
import { createAppI18n } from "@/app/i18n";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
  type SetSessionPinnedRequest,
} from "@/shared/projects";
import type { ProjectSessionSearchResult } from "@/shared/sessions";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useConversationSearchStore } from "@/stores/conversationSearch";
import { useProjectStore } from "@/stores/project";
import { useProjectIndexStore } from "@/stores/projectIndex";
import SessionGroupDialog from "@/components/sessions/SessionGroupDialog.vue";
import { SESSION_DRAG_TYPE } from "@/lib/sessionDrag";
import AllProjectsSessionList from "../AllProjectsSessionList.vue";
import SessionHistoryItem from "../SessionHistoryItem.vue";

function project(id: string, name: string): PineProject {
  return {
    createdAt: "2026-08-24T00:00:00.000Z",
    defaultFolderId: "folder",
    folders: [],
    id,
    name,
    schemaVersion: 1,
    updatedAt: "2026-08-24T00:00:00.000Z",
  };
}

const pine = project("9ab0b15f-331f-4aa6-8056-cd2be3bf7414", "Pine");
const noProject = project(TEMPORARY_WORKSPACE_PROJECT_ID, "Temporary");

const sessions: ProjectSessionSearchResult[] = [
  {
    createdAt: "2026-10-05T00:00:00.000Z",
    id: "019cfe51-7166-79b9-a5b9-c652fcca9eab",
    messageCount: 2,
    name: "Fix the tab bar",
    projectId: pine.id,
    updatedAt: "2026-10-05T00:01:00.000Z",
  },
  {
    createdAt: "2026-10-04T00:00:00.000Z",
    id: "019cfe51-7166-79b9-a5b9-c652fcca9eac",
    messageCount: 2,
    preview: "Plan a trip",
    projectId: noProject.id,
    updatedAt: "2026-10-04T00:01:00.000Z",
  },
];

/** Rows fold in and out unless the user asks for reduced motion. */
function setReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({
      matches: media.includes("prefers-reduced-motion") && reduce,
      media,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

beforeEach(() => {
  localStorage.clear();
  // Most tests read the list as it settles; one checks the fold-out.
  setReducedMotion(true);
});

async function mountList(
  options: {
    projects?: PineProject[];
    sessions?: ProjectSessionSearchResult[];
    listAllRecentSessions?: () => Promise<{
      sessions: ProjectSessionSearchResult[];
    }>;
  } = {},
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }],
  });
  await router.push("/");
  const updateProjectSessionGroups = vi.fn(
    ({ id, sessionGroups }: { id: string; sessionGroups: unknown[] }) =>
      Promise.resolve({
        project: {
          ...(options.projects ?? [noProject, pine]).find(
            (candidate) => candidate.id === id,
          )!,
          sessionGroups,
        },
      }),
  );
  const setSessionPinned = vi.fn(
    ({ id, sessionId, pinned }: SetSessionPinnedRequest) => {
      const current = useProjectStore().projectById(id)!;
      const pinnedSessions = { ...current.pinnedSessions };
      if (pinned) pinnedSessions[sessionId] = "2026-12-17T00:00:00.000Z";
      else delete pinnedSessions[sessionId];
      return Promise.resolve({ project: { ...current, pinnedSessions } });
    },
  );
  const openProject = vi.fn(({ id }: { id: string }) =>
    Promise.resolve({
      project: (options.projects ?? [noProject, pine]).find(
        (candidate) => candidate.id === id,
      )!,
    }),
  );
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      listAllRecentSessions: options.listAllRecentSessions
        ? vi.fn(options.listAllRecentSessions)
        : vi.fn().mockResolvedValue({ sessions: options.sessions ?? sessions }),
      deleteProject: vi.fn().mockResolvedValue({ deleted: true }),
      openProject,
      updateProjectSessionGroups,
      setSessionPinned,
    },
  });
  const projectStore = useProjectStore();
  projectStore.projects = options.projects ?? [noProject, pine];
  projectStore.openProjectIds = new Set([noProject.id]);
  projectStore.setCurrentProject(noProject.id);
  const wrapper = mount(SidebarProvider, {
    slots: { default: () => h(AllProjectsSessionList) },
    global: { plugins: [pinia, router, createAppI18n("zh-CN")] },
  });
  await flushPromises();
  return {
    router,
    wrapper,
    openProject,
    setSessionPinned,
    updateProjectSessionGroups,
  };
}

describe("AllProjectsSessionList", () => {
  it("places project management below New session and opens it on click", async () => {
    const { wrapper } = await mountList();
    const actions = wrapper
      .findAll('[data-slot="sidebar-menu"]')[0]
      .findAll("button");
    // The Assistant's entry sits above them all, outside any project.
    expect(actions.map((button) => button.text())).toEqual([
      "指挥中心",
      "搜索会话⌘K",
      "新会话⌘N",
      "项目管理⌘P",
      "更多功能",
    ]);
    await actions[3].trigger("click");
    expect(
      wrapper.findComponent(AllProjectsSessionList).emitted("manageProjects"),
    ).toHaveLength(1);

    wrapper.unmount();
  });

  it("pops the managers out beside the sidebar from More", async () => {
    const { wrapper } = await mountList();
    const list = wrapper.findComponent(AllProjectsSessionList);
    const more = wrapper.get('[data-testid="sidebar-more"]');
    const entries = () =>
      [
        ...document.querySelectorAll(
          '[data-testid^="manage-"], [data-testid="open-usage"], [data-testid="open-guides"]',
        ),
      ].map((entry) => entry.textContent?.trim());
    expect(entries()).toEqual([]);

    await more.trigger("click");
    await flushPromises();
    // The menu opens as its own layer beside the sidebar, not inside the list.
    expect(
      document.querySelector('[data-slot="popover-content"]'),
    ).not.toBeNull();
    expect(entries()).toEqual([
      "自动化⌘U",
      "工作技能⌘S",
      "MCP 服务器⌘/",
      "记忆",
      "使用情况",
      "指南",
    ]);

    for (const [testId, event] of [
      ["manage-automations", "manageAutomations"],
      ["manage-skills", "manageSkills"],
      ["manage-mcp", "manageMcp"],
      ["manage-memory", "manageMemory"],
      ["open-usage", "openUsage"],
    ] as const) {
      if (!document.querySelector('[data-slot="popover-content"]')) {
        await more.trigger("click");
        await flushPromises();
      }
      document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click();
      await flushPromises();
      expect(list.emitted(event)).toHaveLength(1);
      // Choosing one closes the menu before its dialog opens.
      expect(entries()).toEqual([]);
    }

    await more.trigger("click");
    await flushPromises();
    document.querySelector<HTMLElement>('[data-testid="open-guides"]')!.click();
    await flushPromises();
    expect(useHelpStore().isOverviewOpen).toBe(true);
    expect(entries()).toEqual([]);
    wrapper.unmount();
  });

  it("keeps the automation count on More while the menu is closed", async () => {
    const { wrapper } = await mountList();
    useAutomationsStore().unread = 2;
    await flushPromises();
    expect(
      wrapper.get('[data-testid="automation-unread-summary"]').text(),
    ).toBe("2");

    await wrapper.get('[data-testid="sidebar-more"]').trigger("click");
    await flushPromises();
    expect(
      wrapper.find('[data-testid="automation-unread-summary"]').exists(),
    ).toBe(false);
    expect(
      document.querySelector('[data-testid="automation-unread"]')?.textContent,
    ).toBe("2");
    wrapper.unmount();
  });

  it("makes a project a cloud project from its context menu", async () => {
    const { wrapper } = await mountList();
    const item = async () => {
      await wrapper
        .get(`[data-project-toggle="${pine.id}"]`)
        .trigger("contextmenu");
      await flushPromises();
      return document.querySelector<HTMLElement>(
        '[data-project-action="sync"]',
      );
    };
    // Without a sync service there is nothing to offer.
    expect(await item()).toBeNull();
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape" }),
    );

    const sync = useAccountSyncStore();
    sync.status = {
      isAvailable: true,
      scope: { settings: true, projects: true },
      settingsEnabled: false,
      isLocked: false,
      projects: [],
      indicator: { kind: "quiet" },
    };
    const entry = await item();
    expect(entry?.textContent).toContain("设为云端项目");
    entry!.click();
    // Signed out, signing in comes first.
    expect(sync.settingsRequests).toBe(1);
    expect(sync.isProjectOpen).toBe(false);

    useAldineAccountStore().status = {
      state: "signed-in",
    };
    await flushPromises();
    (await item())!.click();
    expect(sync.isProjectOpen).toBe(true);
    expect(sync.openedProjectId).toBe(pine.id);
    wrapper.unmount();
  });

  it("indexes a project from its context menu", async () => {
    const { wrapper, openProject } = await mountList();
    const toggle = wrapper.get<HTMLElement>(
      `[data-project-toggle="${pine.id}"]`,
    );
    // Only an attached row can hold the focus.
    const root = wrapper.element as HTMLElement;
    document.body.append(root);
    toggle.element.focus();
    await toggle.trigger("contextmenu");
    await flushPromises();

    document
      .querySelector<HTMLElement>('[data-project-action="index"]')!
      .click();
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve));

    const tabs = useContentTabsStore().tabs;
    expect(openProject).toHaveBeenCalledWith({ id: pine.id });
    // The untouched new session is taken for it, without asking again.
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toMatchObject({ projectId: pine.id });
    expect(useProjectIndexStore().offeredProject).toBeNull();
    expect(useProjectIndexStore().pendingPrompt).toMatchObject({
      tabId: tabs[0].id,
      text: expect.stringContaining("项目记忆"),
    });
    // The focus is left for the composer.
    expect(document.activeElement).not.toBe(toggle.element);
    wrapper.unmount();
    root.remove();
  });

  it("edits or deletes a project from its context menu, except the workspace", async () => {
    const { wrapper } = await mountList();
    const toggle = (id: string) => wrapper.get(`[data-project-toggle="${id}"]`);

    await toggle(noProject.id).trigger("contextmenu");
    await flushPromises();
    expect(document.querySelector("[data-project-action]")).toBeNull();

    await toggle(pine.id).trigger("contextmenu");
    await flushPromises();
    const deleteItem = document.querySelector<HTMLElement>(
      '[data-project-action="delete"]',
    );
    expect(
      document.querySelector('[data-project-action="edit"]'),
    ).not.toBeNull();
    deleteItem!.click();
    await flushPromises();
    expect(window.pine.deleteProject).not.toHaveBeenCalled();

    document
      .querySelector<HTMLElement>('[data-action="confirm-delete-project"]')!
      .click();
    await flushPromises();
    expect(window.pine.deleteProject).toHaveBeenCalledWith({ id: pine.id });
    expect(wrapper.find(`[data-project-toggle="${pine.id}"]`).exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  describe("arranging projects", () => {
    const projects = [
      noProject,
      ...["a", "b", "c"].map((id) => project(id, id.toUpperCase())),
    ];
    const order = (wrapper: VueWrapper) =>
      wrapper
        .findAll("[data-project-toggle]")
        .map((row) => row.attributes("data-project-toggle"));
    const pointer = (type: string, clientY: number) =>
      new MouseEvent(type, { button: 0, clientY, bubbles: true });

    /** Every project 100px high and stacked, as jsdom lays nothing out. */
    function stubLayout() {
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
        function (this: HTMLElement) {
          return this.dataset.projectItem ? 100 : 0;
        },
      );
      vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(
        function (this: HTMLElement) {
          return (
            [
              ...this.parentElement!.querySelectorAll("[data-project-item]"),
            ].indexOf(this) * 100
          );
        },
      );
    }
    afterEach(() => vi.restoreAllMocks());

    async function drag(wrapper: VueWrapper, id: string, by: number) {
      const toggle = wrapper.get(`[data-project-toggle="${id}"]`);
      toggle.element.dispatchEvent(pointer("pointerdown", 0));
      window.dispatchEvent(pointer("pointermove", by));
      await flushPromises();
    }

    it("reorders by dragging a title, without collapsing it", async () => {
      stubLayout();
      const { wrapper } = await mountList({ projects });
      // The click that ends a drag is stopped on its way down from the window.
      document.body.append(wrapper.element);
      await drag(wrapper, "a", 120);
      // Nothing is rendered again until the drop; "b" has stepped aside.
      expect(order(wrapper)).toEqual([noProject.id, "a", "b", "c"]);
      expect(
        wrapper.get<HTMLElement>('[data-project-item="b"]').element.style
          .transform,
      ).toBe("translate3d(0, -100px, 0)");
      window.dispatchEvent(pointer("pointerup", 120));
      const toggle = wrapper.get('[data-project-toggle="a"]');
      (toggle.element as HTMLElement).click();
      await flushPromises();
      expect(order(wrapper)).toEqual([noProject.id, "b", "a", "c"]);
      expect(toggle.attributes("aria-expanded")).toBe("true");
      wrapper.unmount();
    });

    it("keeps the order through updates, with new projects first", async () => {
      stubLayout();
      const { wrapper } = await mountList({ projects });
      await drag(wrapper, "a", 250);
      window.dispatchEvent(pointer("pointerup", 250));
      await flushPromises();
      const [none, a, b, c] = projects;
      useProjectStore().projects = [none, project("new", "New"), c, b, a];
      await flushPromises();
      expect(order(wrapper)).toEqual([noProject.id, "new", "b", "c", "a"]);
      // Another window, or Pine started again, lists the most recent first.
      wrapper.unmount();
      const again = await mountList({ projects });
      expect(order(again.wrapper)).toEqual([noProject.id, "a", "b", "c"]);
      again.wrapper.unmount();
    });

    it("puts the project back on Escape and ignores the workspace", async () => {
      stubLayout();
      const { wrapper } = await mountList({ projects });
      await drag(wrapper, "a", 250);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      window.dispatchEvent(pointer("pointerup", 250));
      await flushPromises();
      expect(order(wrapper)).toEqual([noProject.id, "a", "b", "c"]);
      expect(useSessionHistoryStore().projectOrder).toBeNull();
      await drag(wrapper, noProject.id, 250);
      window.dispatchEvent(pointer("pointerup", 250));
      await flushPromises();
      expect(useSessionHistoryStore().projectOrder).toBeNull();
      wrapper.unmount();
    });

    it("moves with the keyboard and goes back to recent from the menu", async () => {
      const { wrapper } = await mountList({ projects });
      const toggle = wrapper.get('[data-project-toggle="b"]');
      await toggle.trigger("contextmenu");
      await flushPromises();
      const sort = () =>
        document.querySelector<HTMLElement>(
          '[data-project-action="sort-recent"]',
        );
      // Nothing to undo yet.
      expect(document.querySelector("[data-project-action]")).not.toBeNull();
      expect(sort()).toBeNull();
      await toggle.trigger("keydown", { key: "ArrowDown", altKey: true });
      await flushPromises();
      expect(order(wrapper)).toEqual([noProject.id, "a", "c", "b"]);
      await toggle.trigger("contextmenu");
      await flushPromises();
      sort()!.click();
      await flushPromises();
      expect(order(wrapper)).toEqual([noProject.id, "a", "b", "c"]);
      expect(useSessionHistoryStore().projectOrder).toBeNull();
      wrapper.unmount();
    });
  });

  it("opens a session with its search from the right-click menu", async () => {
    const { wrapper } = await mountList();
    await wrapper
      .get(`[data-session-id="${sessions[0].id}"]`)
      .trigger("contextmenu");
    await flushPromises();
    document
      .querySelector<HTMLElement>('[data-session-action="search"]')!
      .click();
    await vi.waitFor(() =>
      expect(useConversationSearchStore().requestedSessionId).toBe(
        sessions[0].id,
      ),
    );
    expect(useContentTabsStore().tabs).toContainEqual(
      expect.objectContaining({ kind: "session", sessionId: sessions[0].id }),
    );
    wrapper.unmount();
  });

  it("nests sessions under their project and keeps empty projects", async () => {
    const empty = project("empty", "Empty project");
    const { wrapper } = await mountList({ projects: [noProject, pine, empty] });
    const toggles = wrapper.findAll("[data-project-toggle]");
    expect(toggles.map((row) => row.text())).toEqual([
      "无项目",
      "Pine",
      "Empty project",
    ]);
    const pineGroup = wrapper
      .get(`[data-project-toggle="${pine.id}"]`)
      .element.closest("li")!;
    expect(pineGroup.textContent).toContain("Fix the tab bar");
    expect(pineGroup.textContent).not.toContain("Plan a trip");
    expect(wrapper.findAll("[data-session-id]")).toHaveLength(2);
    expect(wrapper.find('[data-slot="session-project"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("还没有会话");
    expect(wrapper.text()).not.toContain("更久以前");
    wrapper.unmount();
  });

  it("collapses projects independently and remembers them", async () => {
    const { wrapper } = await mountList();
    const toggle = wrapper.get(`[data-project-toggle="${pine.id}"]`);
    expect(toggle.attributes("aria-expanded")).toBe("true");
    await toggle.trigger("click");
    await flushPromises();
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(wrapper.find(`[data-session-id="${sessions[0].id}"]`).exists()).toBe(
      false,
    );
    expect(wrapper.find(`[data-session-id="${sessions[1].id}"]`).exists()).toBe(
      true,
    );
    expect(
      JSON.parse(localStorage.getItem(SESSION_HISTORY_STORAGE_KEY)!),
    ).toEqual([pine.id]);
    wrapper.unmount();
    const remounted = await mountList();
    expect(
      remounted.wrapper
        .get(`[data-project-toggle="${pine.id}"]`)
        .attributes("aria-expanded"),
    ).toBe("false");
    remounted.wrapper.unmount();
  });

  it("shows five recent sessions per project, then reveals more independently", async () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...sessions[0],
      id: `session-${index}`,
      name: `Conversation ${index}`,
    }));
    const { wrapper } = await mountList({ sessions: [...many, sessions[1]] });
    expect(wrapper.findAll(`[data-project-id="${pine.id}"]`)).toHaveLength(5);
    await wrapper.get(`[data-project-show-more="${pine.id}"]`).trigger("click");
    expect(wrapper.findAll(`[data-project-id="${pine.id}"]`)).toHaveLength(10);
    expect(wrapper.findAll(`[data-project-id="${noProject.id}"]`)).toHaveLength(
      1,
    );
    await wrapper.get(`[data-project-show-more="${pine.id}"]`).trigger("click");
    expect(wrapper.findAll(`[data-project-id="${pine.id}"]`)).toHaveLength(12);
    expect(wrapper.find("[data-project-show-more]").exists()).toBe(false);

    const toggle = wrapper.get(`[data-project-toggle="${pine.id}"]`);
    await toggle.trigger("click");
    await flushPromises();
    await toggle.trigger("click");
    await flushPromises();
    expect(wrapper.findAll(`[data-project-id="${pine.id}"]`)).toHaveLength(5);
    expect(wrapper.findAll(`[data-project-id="${noProject.id}"]`)).toHaveLength(
      1,
    );
    await wrapper.get(`[data-project-show-more="${pine.id}"]`).trigger("click");
    expect(wrapper.findAll(`[data-project-id="${pine.id}"]`)).toHaveLength(10);
    wrapper.unmount();
  });

  it("shows five sub-sessions per parent, then more, and resets on reopening", async () => {
    const parent = { ...sessions[0], id: "parent" };
    const children = Array.from({ length: 12 }, (_, index) => ({
      ...sessions[0],
      id: `child-${index}`,
    }));
    const withChildren = {
      ...pine,
      sessionParents: Object.fromEntries(
        children.map((child) => [child.id, parent.id]),
      ),
    };
    const { wrapper } = await mountList({
      projects: [noProject, withChildren],
      sessions: [parent, ...children],
    });
    const subRows = () => wrapper.findAll("[data-sub-session]");
    const showMore = () =>
      wrapper.get(`[data-sub-sessions-show-more="${parent.id}"]`);
    expect(subRows()).toHaveLength(5);
    await showMore().trigger("click");
    expect(subRows()).toHaveLength(10);
    await showMore().trigger("click");
    expect(subRows()).toHaveLength(12);
    expect(wrapper.find("[data-sub-sessions-show-more]").exists()).toBe(false);

    const historyStore = useSessionHistoryStore();
    historyStore.setOpen(parent.id, false);
    await flushPromises();
    expect(subRows()).toHaveLength(0);
    historyStore.setOpen(parent.id, true);
    await flushPromises();
    expect(subRows()).toHaveLength(5);
    expect(
      wrapper.find(`[data-sub-sessions-show-more="${parent.id}"]`).exists(),
    ).toBe(true);
    wrapper.unmount();
  });

  it.each([
    ["in the project", []],
    ["in a folder", [{ id: "group", name: "Folder", sessionIds: ["parent"] }]],
  ])(
    "ends the tree line at the last listed sub-session %s",
    async (_place, sessionGroups) => {
      const parent = { ...sessions[0], id: "parent" };
      const children = Array.from({ length: 12 }, (_, index) => ({
        ...sessions[0],
        id: `child-${index}`,
      }));
      const withChildren = {
        ...pine,
        sessionGroups,
        sessionParents: Object.fromEntries(
          children.map((child) => [child.id, parent.id]),
        ),
      };
      const { wrapper, router } = await mountList({
        projects: [noProject, withChildren],
        sessions: [parent, ...children],
      });
      const lineHeight = () =>
        wrapper.get<HTMLElement>('[data-slot="session-tree-line"]').element
          .style.height;
      expect(lineHeight()).toBe("calc(5 * 2rem - 1.125rem)");
      await wrapper
        .get(`[data-sub-sessions-show-more="${parent.id}"]`)
        .trigger("click");
      expect(lineHeight()).toBe("calc(10 * 2rem - 1.125rem)");

      // The open sub-session is listed past the limit, so the line reaches it.
      const tab = useContentTabsStore().openSession(children[11], pine.id);
      await router.push({ query: { tab: tab.id } });
      await flushPromises();
      expect(lineHeight()).toBe("calc(11 * 2rem - 1.125rem)");
      wrapper.unmount();
    },
  );

  it("reveals an older active session when returning through a tab", async () => {
    const many = Array.from({ length: 8 }, (_, index) => ({
      ...sessions[0],
      id: `session-${index}`,
    }));
    const { wrapper, router } = await mountList({ sessions: many });
    useSessionHistoryStore().setOpen(pine.id, false);
    const tab = useContentTabsStore().openSession(many[7], pine.id);
    await router.push({ query: { tab: tab.id } });
    await flushPromises();
    const selected = wrapper.get('[data-session-id="session-7"]');
    expect(selected.attributes("data-active")).toBe("true");
    expect(wrapper.findAll("[data-session-id]")).toHaveLength(6);
    wrapper.unmount();
  });

  it("creates a draft in the chosen project without toggling it", async () => {
    const { wrapper } = await mountList();
    useSessionHistoryStore().setOpen(pine.id, false);
    await wrapper
      .get(`[data-project-new-session="${pine.id}"]`)
      .trigger("click");
    await flushPromises();
    const tab = useContentTabsStore().tabs.find(
      (candidate) =>
        candidate.kind === "session" && candidate.projectId === pine.id,
    );
    expect(tab).toMatchObject({ state: "draft", projectId: pine.id });
    wrapper.unmount();
  });

  it("updates grouped history after sessions change or a project is removed", async () => {
    const { wrapper } = await mountList();
    useSessionStore().allRecentSessions = [sessions[1]];
    await flushPromises();
    expect(wrapper.find(`[data-session-id="${sessions[0].id}"]`).exists()).toBe(
      false,
    );
    expect(wrapper.find(`[data-project-toggle="${pine.id}"]`).exists()).toBe(
      true,
    );
    useProjectStore().projects = [noProject];
    await flushPromises();
    expect(wrapper.find(`[data-project-toggle="${pine.id}"]`).exists()).toBe(
      false,
    );
    expect(wrapper.findAll("[data-session-id]")).toHaveLength(1);
    wrapper.unmount();
  });

  it("opens a session in its own project", async () => {
    const { router, wrapper, openProject } = await mountList();
    await wrapper.get(`[data-session-id="${sessions[0].id}"]`).trigger("click");
    await flushPromises();
    expect(openProject).toHaveBeenCalledWith(
      expect.objectContaining({ id: pine.id }),
    );
    const tab = useContentTabsStore().tabs.find(
      (candidate) =>
        candidate.kind === "session" &&
        candidate.state === "bound" &&
        candidate.sessionId === sessions[0].id,
    );
    expect(tab?.projectId).toBe(pine.id);
    expect(router.currentRoute.value.query.tab).toBe(tab?.id);
    wrapper.unmount();
  });

  const pinnedIds = (
    wrapper: Awaited<ReturnType<typeof mountList>>["wrapper"],
  ) =>
    wrapper
      .findAll('[data-testid="pinned-sessions"] [data-session-id]')
      .map((row) => row.attributes("data-session-id"));

  it("pins a session from its context menu and unpins it again", async () => {
    const { wrapper, setSessionPinned } = await mountList();
    const id = sessions[0].id;
    const choosePin = async () => {
      await wrapper.get(`[data-session-id="${id}"]`).trigger("contextmenu");
      await flushPromises();
      const item = document.querySelector<HTMLElement>(
        '[data-session-action="pin"]',
      )!;
      const label = item.textContent?.trim();
      item.click();
      await flushPromises();
      return label;
    };
    expect(wrapper.find('[data-testid="pinned-sessions"]').exists()).toBe(
      false,
    );
    // Pinning shows where the session went, even into a collapsed group.
    useSessionHistoryStore().setOpen("pinned", false);

    expect(await choosePin()).toBe("置顶");
    expect(setSessionPinned).toHaveBeenCalledWith({
      id: pine.id,
      sessionId: id,
      pinned: true,
    });
    expect(pinnedIds(wrapper)).toEqual([id]);
    expect(wrapper.findAll(`[data-session-id="${id}"]`)).toHaveLength(1);
    expect(wrapper.get(`[data-session-id="${id}"]`).attributes("title")).toBe(
      "Fix the tab bar · Pine",
    );
    // The project's only session is pinned, which is not "no sessions".
    expect(wrapper.text()).not.toContain("还没有会话");

    expect(await choosePin()).toBe("取消置顶");
    expect(wrapper.find('[data-testid="pinned-sessions"]').exists()).toBe(
      false,
    );
    expect(wrapper.findAll(`[data-session-id="${id}"]`)).toHaveLength(1);
    wrapper.unmount();
  });

  it("lists pins of every project above the projects, newest pin first", async () => {
    const child = { ...sessions[0], id: "child" };
    const { wrapper } = await mountList({
      projects: [
        {
          ...noProject,
          pinnedSessions: { [sessions[1].id]: "2026-12-02T00:00:00.000Z" },
        },
        {
          ...pine,
          sessionGroups: [
            { id: "folder-1", name: "Research", sessionIds: [sessions[0].id] },
          ],
          sessionParents: { child: sessions[0].id },
          pinnedSessions: {
            [sessions[0].id]: "2026-12-01T00:00:00.000Z",
            gone: "2026-12-03T00:00:00.000Z",
          },
        },
      ],
      sessions: [...sessions, child],
    });
    expect(pinnedIds(wrapper)).toEqual([
      sessions[1].id,
      sessions[0].id,
      "child",
    ]);
    expect(wrapper.findAll("[data-session-id]")).toHaveLength(3);
    expect(wrapper.text()).not.toContain("该文件夹暂无会话");
    const pinned = wrapper.get('[data-testid="pinned-sessions"]').element;
    const project = wrapper.get(`[data-project-toggle="${noProject.id}"]`);
    expect(
      pinned.compareDocumentPosition(project.element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // A sub-session follows its parent, so it has no pin of its own.
    await wrapper.get('[data-session-id="child"]').trigger("contextmenu");
    await flushPromises();
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    expect(document.querySelector('[data-session-action="pin"]')).toBeNull();
    wrapper.unmount();
  });

  it("opens Pinned, not the project, for a pinned session reached through a tab", async () => {
    const { wrapper, router } = await mountList({
      projects: [
        noProject,
        {
          ...pine,
          pinnedSessions: { [sessions[0].id]: "2026-12-01T00:00:00.000Z" },
        },
      ],
    });
    const history = useSessionHistoryStore();
    history.setOpen("pinned", false);
    history.setOpen(pine.id, false);
    const tab = useContentTabsStore().openSession(sessions[0], pine.id);
    await router.push({ query: { tab: tab.id } });
    await flushPromises();
    expect(history.isOpen("pinned")).toBe(true);
    expect(history.isOpen(pine.id)).toBe(false);
    wrapper.unmount();
  });

  it("folds the Pinned header in with the first pin and out with the last", async () => {
    setReducedMotion(false);
    // happy-dom leaves the promise of a cancelled animation unhandled.
    const animate = vi
      .spyOn(Element.prototype, "animate")
      .mockReturnValue({ cancel: vi.fn() } as unknown as Animation);
    const { wrapper } = await mountList();
    vi.useFakeTimers();
    try {
      const store = useProjectStore();
      const header = () => wrapper.find(".pinned-header");
      const pin = async (pinned: boolean) => {
        await store.setSessionPinned(pine.id, sessions[0].id, pinned);
        await wrapper.vm.$nextTick();
      };
      await pin(true);
      expect(header().attributes("data-motion")).toBe("enter");
      await vi.advanceTimersByTimeAsync(1000);
      expect(header().attributes("data-motion")).toBeUndefined();
      await pin(false);
      expect(header().attributes("data-motion")).toBe("leave");
      await vi.advanceTimersByTimeAsync(1000);
      expect(header().exists()).toBe(false);
    } finally {
      vi.useRealTimers();
      animate.mockRestore();
      wrapper.unmount();
    }
  });

  it("nests a project's folders above its loose sessions", async () => {
    const filed = { ...sessions[0], id: "filed", name: "Filed away" };
    const pineWithFolder = {
      ...pine,
      sessionGroups: [
        { id: "folder-1", name: "Research", sessionIds: [filed.id] },
        { id: "folder-2", name: "Empty", sessionIds: [] },
      ],
    };
    const { wrapper } = await mountList({
      projects: [noProject, pineWithFolder],
      sessions: [filed, ...sessions],
    });
    const folder = wrapper
      .get('[data-session-group-id="folder-1"]')
      .element.closest("li")!;
    expect(folder.textContent).toContain("Research");
    expect(folder.querySelector('[data-session-id="filed"]')).not.toBeNull();
    const projectRow = wrapper
      .get(`[data-project-toggle="${pine.id}"]`)
      .element.closest("li")!;
    const rows = Array.from(
      projectRow.querySelectorAll(
        "[data-session-group-toggle], [data-session-id]",
      ),
    ).map((row) => row.textContent?.trim());
    expect(rows).toEqual([
      "Research",
      "Filed away",
      "Empty",
      "Fix the tab bar",
    ]);
    expect(wrapper.text()).toContain("该文件夹暂无会话");

    await wrapper
      .get('[data-session-group-toggle="folder-1"]')
      .trigger("click");
    await flushPromises();
    expect(wrapper.find('[data-session-id="filed"]').exists()).toBe(false);
    expect(useSessionHistoryStore().isOpen("folder-1")).toBe(false);
    wrapper.unmount();
  });

  it("creates a folder from the button beside New session", async () => {
    const { wrapper, updateProjectSessionGroups } = await mountList();
    const projectRow = wrapper
      .get(`[data-project-toggle="${pine.id}"]`)
      .element.closest("li")!;
    const actions = Array.from(
      projectRow.querySelectorAll(":scope > [data-sidebar=menu-action]"),
    );
    expect(actions.map((action) => action.getAttribute("aria-label"))).toEqual([
      "在Pine中新建文件夹",
      "在Pine中新建会话",
    ]);
    await wrapper.get(`[data-project-new-group="${pine.id}"]`).trigger("click");
    const dialog = wrapper.getComponent(SessionGroupDialog);
    expect(dialog.props("open")).toBe(true);
    dialog.vm.$emit("submit", "Research");
    await flushPromises();
    expect(updateProjectSessionGroups).toHaveBeenCalledWith({
      id: pine.id,
      sessionGroups: [
        { id: expect.any(String), name: "Research", sessionIds: [] },
      ],
    });
    expect(wrapper.text()).toContain("Research");
    wrapper.unmount();
  });

  it("files a dragged session into a folder of its own project", async () => {
    const pineWithFolder = {
      ...pine,
      sessionGroups: [{ id: "folder-1", name: "Research", sessionIds: [] }],
    };
    const { wrapper, updateProjectSessionGroups } = await mountList({
      projects: [noProject, pineWithFolder],
    });
    const data = new Map<string, string>();
    const dataTransfer = {
      types: [SESSION_DRAG_TYPE],
      dropEffect: "none",
      effectAllowed: "all",
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? "",
    };
    const folder = wrapper.get('[data-session-group-id="folder-1"]');

    // A session of another project stays where it is.
    await wrapper
      .get(`[data-session-id="${sessions[1].id}"]`)
      .trigger("dragstart", { dataTransfer });
    await folder.trigger("drop", { dataTransfer });
    expect(updateProjectSessionGroups).not.toHaveBeenCalled();

    await wrapper
      .get(`[data-session-id="${sessions[0].id}"]`)
      .trigger("dragstart", { dataTransfer });
    await folder.trigger("dragover", { dataTransfer });
    expect(
      wrapper.get('[data-session-group-toggle="folder-1"]').classes(),
    ).toContain("ring-1");
    await folder.trigger("drop", { dataTransfer });
    await flushPromises();
    expect(updateProjectSessionGroups).toHaveBeenCalledWith({
      id: pine.id,
      sessionGroups: [
        { id: "folder-1", name: "Research", sessionIds: [sessions[0].id] },
      ],
    });
    expect(
      folder.element.querySelector(`[data-session-id="${sessions[0].id}"]`),
    ).not.toBeNull();
    wrapper.unmount();
  });

  it("opens the folder of an active session reached through a tab", async () => {
    const pineWithFolder = {
      ...pine,
      sessionGroups: [
        { id: "folder-1", name: "Research", sessionIds: [sessions[0].id] },
      ],
    };
    const { wrapper, router } = await mountList({
      projects: [noProject, pineWithFolder],
    });
    useSessionHistoryStore().setOpen("folder-1", false);
    await flushPromises();
    expect(wrapper.find(`[data-session-id="${sessions[0].id}"]`).exists()).toBe(
      false,
    );
    const tab = useContentTabsStore().openSession(sessions[0], pine.id);
    await router.push({ query: { tab: tab.id } });
    await flushPromises();
    expect(
      wrapper
        .get(`[data-session-id="${sessions[0].id}"]`)
        .attributes("data-active"),
    ).toBe("true");
    wrapper.unmount();
  });

  it("shows the first loaded rows without folding them in", async () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    try {
      let finishLoad = () => {};
      const loaded = new Promise<{ sessions: ProjectSessionSearchResult[] }>(
        (resolve) => (finishLoad = () => resolve({ sessions })),
      );
      const { wrapper } = await mountList({
        listAllRecentSessions: () => loaded,
      });
      // Projects arrive before their sessions, as when the window opens.
      useProjectStore().projects = [noProject, { ...pine }];
      await flushPromises();
      finishLoad();
      await flushPromises();
      const motions = () =>
        wrapper
          .findAllComponents(SessionHistoryItem)
          .map((item) => item.props("motion"));
      expect(motions()).toHaveLength(2);
      expect(motions().every((motion) => motion === undefined)).toBe(true);

      const added = { ...sessions[0], id: "added", name: "Added" };
      useSessionStore().allRecentSessions = [added, ...sessions];
      await flushPromises();
      expect(
        wrapper
          .findAllComponents(SessionHistoryItem)
          .find((item) => item.props("session").id === "added")
          ?.props("motion"),
      ).toBe("enter");
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not fold in rows of a load that overtook the first one", async () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    try {
      const pending: ((sessions: ProjectSessionSearchResult[]) => void)[] = [];
      const { wrapper } = await mountList({
        listAllRecentSessions: () =>
          new Promise((resolve) =>
            pending.push((list) => resolve({ sessions: list })),
          ),
      });
      // A project added at startup starts a second load before the first ends.
      const extra = { ...pine, id: "extra", name: "Extra" };
      useProjectStore().projects = [noProject, pine, extra];
      await flushPromises();
      expect(pending).toHaveLength(2);
      // The first, overtaken load ends first and its result is dropped.
      pending[0]([]);
      await flushPromises();
      pending[1](sessions);
      await flushPromises();
      const motions = wrapper
        .findAllComponents(SessionHistoryItem)
        .map((item) => item.props("motion"));
      expect(motions).toHaveLength(2);
      expect(motions.every((motion) => motion === undefined)).toBe(true);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reopens a project at five rows without folding the extra ones out", async () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    try {
      const many = Array.from({ length: 12 }, (_, index) => ({
        ...sessions[0],
        id: `session-${index}`,
        name: `Conversation ${index}`,
      }));
      const { wrapper } = await mountList({ sessions: [...many, sessions[1]] });
      await wrapper
        .get(`[data-project-show-more="${pine.id}"]`)
        .trigger("click");
      vi.advanceTimersByTime(500);
      await flushPromises();
      expect(wrapper.findAll(`[data-project-id="${pine.id}"]`)).toHaveLength(
        10,
      );

      const toggle = wrapper.get(`[data-project-toggle="${pine.id}"]`);
      await toggle.trigger("click");
      await flushPromises();
      await toggle.trigger("click");
      await flushPromises();
      // Straight to five: no rows linger from the longer list.
      expect(wrapper.findAll(`[data-project-id="${pine.id}"]`)).toHaveLength(5);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("settles a fold in one step and leaves other lists' rows alone", async () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    try {
      const parent = { ...sessions[0], id: "parent" };
      const children = Array.from({ length: 4 }, (_, index) => ({
        ...sessions[0],
        id: `child-${index}`,
      }));
      const { wrapper } = await mountList({
        projects: [
          noProject,
          {
            ...pine,
            sessionParents: Object.fromEntries(
              children.map((child) => [child.id, parent.id]),
            ),
          },
        ],
        sessions: [parent, ...children, sessions[1]],
      });
      const rowsOf = (sessionId: string) =>
        wrapper
          .findAllComponents(SessionHistoryRows)
          .map((list) => list.props("rows"))
          .find((rows) => rows.some(({ session }) => session.id === sessionId));
      const otherRows = rowsOf(sessions[1].id);
      expect(otherRows).toBeDefined();

      for (const open of [false, true]) {
        const timers = vi.getTimerCount();
        useSessionHistoryStore().setOpen(parent.id, open);
        await flushPromises();
        // A timer per row would render the whole list once for each of them.
        expect(vi.getTimerCount() - timers).toBe(1);
        vi.advanceTimersByTime(500);
        await flushPromises();
        expect(rowsOf(parent.id)).toHaveLength(open ? 5 : 1);
        expect(rowsOf(parent.id)?.some(({ motion }) => motion)).toBe(false);
        // The same array, so the rows of other projects do not render again.
        expect(rowsOf(sessions[1].id)).toBe(otherRows);
      }
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps a removed row in place, unreachable, while it folds out", async () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    try {
      const { wrapper } = await mountList();
      useSessionStore().allRecentSessions = [sessions[1]];
      await flushPromises();
      const leaving = wrapper.find(`[data-session-id="${sessions[0].id}"]`);
      expect(leaving.exists()).toBe(true);
      expect(leaving.element.closest("li")?.hasAttribute("inert")).toBe(true);

      vi.advanceTimersByTime(500);
      await flushPromises();
      expect(
        wrapper.find(`[data-session-id="${sessions[0].id}"]`).exists(),
      ).toBe(false);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the sidebar's highlighted entry", () => {
  function activeLabels(
    wrapper: Awaited<ReturnType<typeof mountList>>["wrapper"],
  ) {
    return wrapper
      .findAll('[data-slot="sidebar-menu"]')[0]
      .findAll("button")
      .filter((button) => button.attributes("data-active") === "true")
      .map((button) => button.text());
  }

  it("is only the Assistant while its tab is open, and only New session for a new one", async () => {
    const { router, wrapper } = await mountList();
    const tabs = useContentTabsStore();

    // Until its first message the Assistant's tab is a draft, too.
    const assistant = tabs.openAssistant();
    await router.push({ query: { tab: assistant.id } });
    await flushPromises();
    expect(activeLabels(wrapper)).toEqual(["指挥中心"]);

    const draft = tabs.createSessionTab();
    expect(draft.id).not.toBe(assistant.id);
    await router.push({ query: { tab: draft.id } });
    await flushPromises();
    expect(activeLabels(wrapper)).toEqual(["新会话⌘N"]);
  });
});

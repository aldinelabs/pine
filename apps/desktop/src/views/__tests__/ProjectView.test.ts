import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import type { SetupContext } from "vue";
import { beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { ROUTE_NAMES } from "@/router/routes";
import {
  TEMPORARY_WORKSPACE_FOLDER_ID,
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "@/shared/projects";
import { useModelsStore } from "@/stores/models";
import { useOnboardingStore } from "@/stores/onboarding";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";
import { useUpdaterStore } from "@/stores/updater";
import { DRAFT_WORKBENCH_KEY, useWorkbenchStore } from "@/stores/workbench";
import {
  PROJECT_SIDEBAR_VISIBILITY_STORAGE_KEY,
  useProjectSidebarVisibilityStore,
} from "@/stores/projectSidebarVisibility";
import ProjectView from "../ProjectView.vue";
import { showProject } from "@/stores/__tests__/showProject";

const openPreferences = vi.fn();
const exit = vi.hoisted(() => ({
  play: vi.fn<() => Promise<void> | undefined>(),
}));
vi.mock("@/components/onboarding/onboardingExit", () => ({
  playOnboardingExit: exit.play,
}));

const project: PineProject = {
  createdAt: "2026-08-19T12:00:00.000Z",
  defaultFolderId: "cde9a86c-7632-43ac-96d6-c41ddeddce0e",
  folders: [
    {
      access: "read-write",
      id: "cde9a86c-7632-43ac-96d6-c41ddeddce0e",
      isAvailable: true,
      name: "pine",
      path: "/projects/pine",
    },
  ],
  id: "9ab0b15f-331f-4aa6-8056-cd2be3bf7414",
  name: "pine",
  schemaVersion: 1,
  updatedAt: "2026-08-19T12:00:00.000Z",
};

const temporaryWorkspace: PineProject = {
  ...project,
  defaultFolderId: TEMPORARY_WORKSPACE_FOLDER_ID,
  folders: [
    {
      access: "read-write",
      id: TEMPORARY_WORKSPACE_FOLDER_ID,
      isAvailable: true,
      name: "Temporary Workspace",
      path: "/pine/projects/temporary/workspace",
    },
  ],
  id: TEMPORARY_WORKSPACE_PROJECT_ID,
  name: "Temporary Workspace",
};

beforeEach(() => {
  window.localStorage.clear();
});

async function mountView(
  closeProject = vi.fn().mockResolvedValue(undefined),
  platform: "darwin" | "win32" = "darwin",
  windowApi: Record<string, unknown> = {},
) {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      closeProject,
      listProjects: vi.fn().mockResolvedValue({
        projects: [temporaryWorkspace, project],
      }),
      onSessionEvent: vi.fn().mockReturnValue(() => undefined),
      platform,
      setWindowLayout: vi.fn().mockResolvedValue(undefined),
      planWindowResize: vi.fn().mockResolvedValue(0),
      commitWindowResize: vi.fn().mockResolvedValue(undefined),
      ...windowApi,
    },
  });
  const pinia = createPinia();
  setActivePinia(pinia);
  const projectStore = useProjectStore();
  showProject(project);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/",
        name: ROUTE_NAMES.workspace,
        component: { template: "<div />" },
      },
    ],
  });
  await router.push({ name: ROUTE_NAMES.workspace });
  const wrapper = mount(ProjectView, {
    global: {
      plugins: [pinia, router, createAppI18n("zh-CN")],
      stubs: {
        PinePreferencesDialog: {
          setup(_props: unknown, { expose }: SetupContext) {
            expose({ open: openPreferences });
          },
          template: '<button data-pine-preferences type="button" />',
        },
        ProjectContentTabs: { template: "<div />" },
        ProjectSidebar: {
          emits: ["manageProjects"],
          template:
            '<div><button type="button" data-manage-projects @click="$emit(\'manageProjects\')" /></div>',
        },
        SessionSearchOverlay: { template: "<div />" },
        PineUpdateDialog: {
          props: ["open"],
          emits: ["update:open"],
          template:
            '<button data-update-dialog :data-open="String(open)" @click="$emit(\'update:open\', false)" />',
        },
        WorkbenchVersion: true,
      },
    },
  });

  return { closeProject, projectStore, router, wrapper };
}

it("does not open the update by itself when a new version is found", async () => {
  const { wrapper } = await mountView();
  useUpdaterStore().state = {
    automatic: true,
    phase: "ready",
    update: {
      changelog: "Changes",
      internalVersion: "2.0.0",
      publishedAt: "2026-09-15",
      version: "2.0.0",
    },
  };
  await flushPromises();
  expect(wrapper.get("[data-update-dialog]").attributes("data-open")).toBe(
    "false",
  );
  wrapper.unmount();
});

it("has no route back to a project list", async () => {
  const { wrapper } = await mountView();
  const leading = wrapper.get('[data-slot="window-titlebar-leading"]');

  expect(
    wrapper.get('[data-slot="window-titlebar-sidebar-drag-region"]').classes(),
  ).toContain("window-drag");
  expect(leading.element.children).toHaveLength(1);
  expect(leading.element.firstElementChild?.getAttribute("data-slot")).toBe(
    "sidebar-trigger",
  );
  expect(leading.find('[aria-label="关闭项目"]').exists()).toBe(false);
  wrapper.unmount();
});

it.each([project.id, TEMPORARY_WORKSPACE_PROJECT_ID])(
  "opens project management in preferences from project %s",
  async (projectId) => {
    openPreferences.mockClear();
    const { projectStore, wrapper } = await mountView();
    projectStore.setCurrentProject(projectId);
    await wrapper.get("[data-manage-projects]").trigger("click");
    expect(openPreferences).toHaveBeenCalledExactlyOnceWith("projects");
    wrapper.unmount();
  },
);

it("places the Windows logo and preferences before navigation controls", async () => {
  const { wrapper } = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "win32",
  );
  const leading = wrapper.get('[data-slot="window-titlebar-leading"]');

  expect(leading.find('[data-testid="windows-titlebar-logo"]').exists()).toBe(
    true,
  );
  expect(leading.find("[data-pine-preferences]").exists()).toBe(true);
  expect(leading.element.firstElementChild?.getAttribute("data-slot")).toBe(
    "window-titlebar-logo-slot",
  );
  wrapper.unmount();
});

it("opens the workbench beside the conversation and widens the window for it", async () => {
  const planWindowResize = vi.fn().mockResolvedValue(0);
  const { wrapper } = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "darwin",
    { planWindowResize },
  );
  await flushPromises();
  const toggle = wrapper.get('[data-testid="project-workbench-toggle"]');
  const workbenchSidebar = () =>
    wrapper
      .get('[data-testid="project-workbench-provider"] [data-slot="sidebar"]')
      .attributes("data-state");

  expect(toggle.attributes("aria-pressed")).toBe("false");
  expect(workbenchSidebar()).toBe("collapsed");

  await toggle.trigger("click");
  await flushPromises();

  expect(planWindowResize).toHaveBeenLastCalledWith({
    kind: "set-workbench",
    open: true,
    width: 400,
  });
  expect(toggle.attributes("aria-pressed")).toBe("true");
  expect(workbenchSidebar()).toBe("expanded");
  expect(
    wrapper
      .get<HTMLElement>('[data-testid="project-workbench-provider"]')
      .element.style.getPropertyValue("--sidebar-width"),
  ).toBe("400px");

  // The left sidebar's shortcut leaves the workbench alone.
  window.dispatchEvent(
    new KeyboardEvent("keydown", { key: "b", metaKey: true }),
  );
  await flushPromises();
  expect(workbenchSidebar()).toBe("expanded");

  // Cmd+Option+B toggles the workbench; Option turns event.key into "∫".
  window.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "∫",
      code: "KeyB",
      metaKey: true,
      altKey: true,
    }),
  );
  await flushPromises();
  expect(planWindowResize).toHaveBeenLastCalledWith({
    kind: "set-workbench",
    open: false,
    width: 400,
  });
  expect(toggle.attributes("aria-pressed")).toBe("false");
  wrapper.unmount();
});

it("folds the workbench toggle out of the title bar with no tab open", async () => {
  const planWindowResize = vi.fn().mockResolvedValue(0);
  const { wrapper } = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "darwin",
    { planWindowResize },
  );
  await flushPromises();
  const workbench = useWorkbenchStore();
  const toggle = wrapper.get('[data-testid="project-workbench-toggle"]');
  const slot = wrapper.get('[data-slot="project-workbench-toggle-slot"]');

  workbench.setFrontSession(null);
  await flushPromises();
  expect(slot.attributes("data-state")).toBe("collapsed");
  expect(slot.classes()).toContain("w-0");
  expect(slot.attributes("inert")).toBeDefined();
  expect(toggle.attributes("disabled")).toBeDefined();

  window.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "∫",
      code: "KeyB",
      metaKey: true,
      altKey: true,
    }),
  );
  await flushPromises();
  expect(workbench.activeLayout.open).toBe(false);
  expect(planWindowResize).not.toHaveBeenCalledWith(
    expect.objectContaining({ kind: "set-workbench", open: true }),
  );

  workbench.setFrontSession(DRAFT_WORKBENCH_KEY);
  await flushPromises();
  expect(slot.attributes("data-state")).toBe("expanded");
  expect(slot.classes()).not.toContain("w-0");
  expect(slot.attributes("inert")).toBeUndefined();
  expect(toggle.attributes("disabled")).toBeUndefined();
  wrapper.unmount();
});

it("gives manual window resizing to the workbench without a width transition", async () => {
  const originalWidth = Object.getOwnPropertyDescriptor(window, "innerWidth")!;
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: 1400,
  });
  const { wrapper } = await mountView();
  try {
    await flushPromises();
    await wrapper
      .get('[data-testid="project-workbench-toggle"]')
      .trigger("click");
    await flushPromises();

    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1360,
    });
    window.dispatchEvent(new Event("resize"));
    await flushPromises();

    const column = wrapper.get<HTMLElement>(
      '[data-testid="project-workbench-provider"]',
    );
    expect(useWorkbenchStore().width).toBe(360);
    expect(column.element.style.getPropertyValue("--sidebar-width")).toBe(
      "360px",
    );
    expect(column.classes()).toContain(
      "[&_[data-slot=sidebar-container]]:transition-none!",
    );
    expect(column.classes()).toContain(
      "[&_[data-slot=sidebar-gap]]:transition-none!",
    );
  } finally {
    wrapper.unmount();
    Object.defineProperty(window, "innerWidth", originalWidth);
  }
});

it("follows the agent's workbench commands for the active session", async () => {
  const listeners: ((event: unknown) => void)[] = [];
  const { wrapper } = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "darwin",
    {
      onSessionEvent: vi.fn((listener: (event: unknown) => void) => {
        listeners.push(listener);
        return () => undefined;
      }),
    },
  );
  await flushPromises();

  for (const listener of listeners)
    listener({
      type: "workbench-command",
      sessionId: "draft",
      toolCallId: "call-1",
      command: { kind: "open", panel: "preview" },
    });
  await flushPromises();

  expect(
    wrapper
      .get('[data-testid="project-workbench-toggle"]')
      .attributes("aria-pressed"),
  ).toBe("true");
  expect(
    wrapper
      .findAll('[data-testid="workbench-card"]')
      .map((card) => card.attributes("data-panel")),
  ).toEqual(["artifacts", "preview"]);
  wrapper.unmount();
});

it.each([
  [null, true],
  ["false", false],
])(
  "unlocks the project layout and fits the remembered sidebar (%s)",
  async (stored, open) => {
    if (stored)
      window.localStorage.setItem(
        PROJECT_SIDEBAR_VISIBILITY_STORAGE_KEY,
        stored,
      );
    const setWindowLayout = vi.fn().mockResolvedValue(undefined);
    const planWindowResize = vi.fn().mockResolvedValue(0);
    const { wrapper } = await mountView(
      vi.fn().mockResolvedValue(undefined),
      "darwin",
      { setWindowLayout, planWindowResize },
    );
    await flushPromises();

    expect(setWindowLayout).toHaveBeenCalledExactlyOnceWith("project");
    expect(planWindowResize.mock.calls).toEqual([
      [{ kind: "fit-sidebar", open }],
      [{ kind: "set-workbench", open: false, width: 400 }],
    ]);
    expect(useProjectSidebarVisibilityStore().open).toBe(open);
    wrapper.unmount();
  },
);

it("toggles the sidebar with the shortcut and remembers it", async () => {
  const planWindowResize = vi.fn().mockResolvedValue(0);
  const { wrapper } = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "darwin",
    { planWindowResize },
  );
  await flushPromises();
  const left = () =>
    useProjectSidebarVisibilityStore().open ? "expanded" : "collapsed";

  window.dispatchEvent(
    new KeyboardEvent("keydown", { key: "b", metaKey: true }),
  );
  await flushPromises();

  expect(planWindowResize).toHaveBeenLastCalledWith({
    kind: "toggle-sidebar",
    open: false,
  });
  expect(left()).toBe("collapsed");
  expect(
    window.localStorage.getItem(PROJECT_SIDEBAR_VISIBILITY_STORAGE_KEY),
  ).toBe("false");
  wrapper.unmount();
});

it("slides the closing sidebar on the window's timeline with a fixed-width content area", async () => {
  let finishResize = () => {};
  const commitWindowResize = vi.fn(
    () => new Promise<void>((resolve) => (finishResize = resolve)),
  );
  const planWindowResize = vi
    .fn()
    .mockResolvedValueOnce(0)
    .mockResolvedValueOnce(0)
    .mockResolvedValueOnce(-256);
  const { wrapper } = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "darwin",
    { planWindowResize, commitWindowResize },
  );
  await flushPromises();
  const root = () => wrapper.get<HTMLElement>('[data-slot="sidebar-wrapper"]');
  const inset = () => wrapper.get<HTMLElement>('[data-slot="sidebar-inset"]');
  const trailing = () =>
    wrapper.get<HTMLElement>('[data-testid="project-trailing-controls"]');
  const workbenchColumn = () =>
    wrapper.get<HTMLElement>('[data-testid="project-workbench-provider"]');
  const visibility = useProjectSidebarVisibilityStore();

  await wrapper.get('[data-sidebar="trigger"]').trigger("click");
  await vi.waitFor(() => expect(commitWindowResize).toHaveBeenCalledOnce());

  expect(planWindowResize).toHaveBeenLastCalledWith({
    kind: "toggle-sidebar",
    open: false,
  });
  expect(root().element.style.width).toBe(`${window.innerWidth}px`);
  expect(root().element.style.contain).toBe("layout");
  expect(inset().element.style.flexGrow).toBe("0");
  await vi.waitFor(() => expect(visibility.open).toBe(false));
  expect(trailing().element.style.transform).toBe("translateX(-256px)");
  // The workbench column rides the narrowing window edge too.
  expect(
    workbenchColumn().element.style.getPropertyValue("--window-edge-shift"),
  ).toBe("-256px");
  expect(workbenchColumn().classes()).toContain(
    "[&_[data-slot=sidebar-container]]:translate-x-(--window-edge-shift)",
  );

  finishResize();
  await vi.waitFor(() => expect(root().element.style.width).toBe(""));
  expect(inset().element.style.flexGrow).toBe("");
  expect(trailing().element.style.transform).toBe("");
  expect(workbenchColumn().classes()).not.toContain(
    "[&_[data-slot=sidebar-container]]:translate-x-(--window-edge-shift)",
  );
  wrapper.unmount();
});

it.each([",", "k", "p", "s", "/", "u"])(
  "handles the Cmd+%s sidebar shortcut",
  async (key) => {
    openPreferences.mockClear();
    const { wrapper } = await mountView();
    const event = new KeyboardEvent("keydown", {
      cancelable: true,
      key,
      metaKey: true,
    });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    if (key === "p") {
      expect(openPreferences).toHaveBeenCalledExactlyOnceWith("projects");
    }
    if (key === ",") {
      expect(openPreferences).toHaveBeenCalledExactlyOnceWith();
    }
    wrapper.unmount();
  },
);

/** A window of 1120 on a screen of the given width, as main resizes it. */
async function mountResizableView(screenWidth: number) {
  const original = Object.getOwnPropertyDescriptor(window, "innerWidth")!;
  const setWidth = (value: number) =>
    Object.defineProperty(window, "innerWidth", { configurable: true, value });
  setWidth(1120);
  let planned = 0;
  const planWindowResize = vi.fn((request: Record<string, unknown>) => {
    const change =
      request.kind === "resize-workbench"
        ? Number(request.to) - Number(request.from)
        : request.kind === "set-workbench"
          ? request.open === useWorkbenchStore().displayedOpen
            ? 0
            : Number(request.width) * (request.open ? 1 : -1)
          : 0;
    planned = Math.min(change, screenWidth - window.innerWidth);
    return Promise.resolve(planned);
  });
  const commitWindowResize = vi.fn(() => {
    setWidth(window.innerWidth + planned);
    return Promise.resolve();
  });
  const mounted = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "darwin",
    { planWindowResize, commitWindowResize },
  );
  await flushPromises();
  return {
    planWindowResize,
    restore: () => {
      mounted.wrapper.unmount();
      Object.defineProperty(window, "innerWidth", original);
    },
  };
}

const arrange = (width: "standard" | "wide") =>
  ({ kind: "arrange", top: "preview", bottom: null, width }) as const;

it("resizes the window when the agent changes the workbench's width", async () => {
  const { planWindowResize, restore } = await mountResizableView(2560);
  try {
    const workbench = useWorkbenchStore();
    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("standard"));
    await vi.waitFor(() => expect(window.innerWidth).toBe(1520));
    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("wide"));
    await vi.waitFor(() => expect(workbench.width).toBe(720));
    expect(planWindowResize).toHaveBeenLastCalledWith({
      kind: "resize-workbench",
      from: 400,
      to: 720,
      usualWidth: 400,
      spare: 384,
    });
    expect(window.innerWidth).toBe(1840);

    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("standard"));
    await vi.waitFor(() => expect(window.innerWidth).toBe(1520));
    await vi.waitFor(() => expect(workbench.width).toBe(400));

    // Sizing the column by hand leaves the window alone.
    const calls = planWindowResize.mock.calls.length;
    workbench.setWidthByUser(600);
    await flushPromises();
    expect(planWindowResize).toHaveBeenCalledTimes(calls);
    expect(window.innerWidth).toBe(1520);
  } finally {
    restore();
  }
});

it("opens straight to a wide workbench and closes by the same width", async () => {
  const { planWindowResize, restore } = await mountResizableView(2560);
  try {
    const workbench = useWorkbenchStore();
    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("wide"));
    await vi.waitFor(() => expect(window.innerWidth).toBe(1840));
    await vi.waitFor(() => expect(workbench.width).toBe(720));
    workbench.setOpen(false);
    await vi.waitFor(() => expect(window.innerWidth).toBe(1120));
    expect(planWindowResize).toHaveBeenLastCalledWith(
      expect.objectContaining({ open: false, width: 720, usualWidth: 400 }),
    );
  } finally {
    restore();
  }
});

it("takes from the conversation only what the screen cannot give", async () => {
  const { restore } = await mountResizableView(1600);
  try {
    const workbench = useWorkbenchStore();
    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("standard"));
    await vi.waitFor(() => expect(window.innerWidth).toBe(1520));
    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("wide"));
    await vi.waitFor(() => expect(workbench.width).toBe(720));
    expect(window.innerWidth).toBe(1600);
  } finally {
    restore();
  }
});

it("makes room in the window for a width asked for while it still opens", async () => {
  const { restore } = await mountResizableView(2560);
  try {
    const workbench = useWorkbenchStore();
    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("standard"));
    await vi.waitFor(() => expect(workbench.displayedOpen).toBe(true));
    workbench.apply(DRAFT_WORKBENCH_KEY, arrange("wide"));
    await vi.waitFor(() => expect(workbench.width).toBe(720));
    await vi.waitFor(() => expect(window.innerWidth).toBe(1840));
  } finally {
    restore();
  }
});

it("follows each session's width when switching, without drifting", async () => {
  const { restore } = await mountResizableView(2560);
  try {
    const workbench = useWorkbenchStore();
    const sessions = useSessionStore();
    const show = (id: string) => {
      sessions.activeSession = {
        id,
        createdAt: "",
        updatedAt: "",
        messageCount: 1,
      };
    };
    workbench.apply("plain", arrange("standard"));
    workbench.apply("refining", arrange("wide"));
    show("plain");
    await vi.waitFor(() => expect(window.innerWidth).toBe(1520));
    for (let round = 0; round < 3; round += 1) {
      show("refining");
      await vi.waitFor(() => expect(window.innerWidth).toBe(1840));
      await vi.waitFor(() => expect(workbench.width).toBe(720));
      show("plain");
      await vi.waitFor(() => expect(window.innerWidth).toBe(1520));
      await vi.waitFor(() => expect(workbench.width).toBe(400));
    }
  } finally {
    restore();
  }
});

it("opens the remembered workbench only after the first-run setup", async () => {
  const planWindowResize = vi.fn().mockResolvedValue(0);
  let finishLoading: (catalog: unknown) => void = () => undefined;
  const { wrapper } = await mountView(
    vi.fn().mockResolvedValue(undefined),
    "darwin",
    {
      planWindowResize,
      getModelCatalog: () =>
        new Promise((resolve) => {
          finishLoading = resolve;
        }),
    },
  );
  const widened = expect.objectContaining({
    kind: "set-workbench",
    open: true,
  });
  const workbench = useWorkbenchStore();
  const onboarding = useOnboardingStore();
  workbench.apply(DRAFT_WORKBENCH_KEY, arrange("standard"));
  await flushPromises();
  expect(workbench.activeLayout.open).toBe(true);
  expect(planWindowResize).not.toHaveBeenCalledWith(widened);

  finishLoading({
    ...useModelsStore().catalog,
    providers: [{ id: "anthropic", name: "Anthropic", configured: false }],
  });
  await flushPromises();
  expect(onboarding.isOpen).toBe(true);
  expect(planWindowResize).not.toHaveBeenCalledWith(widened);

  let finishExit: () => void = () => undefined;
  exit.play.mockReturnValueOnce(
    new Promise((resolve) => {
      finishExit = resolve;
    }),
  );
  onboarding.close();
  await flushPromises();
  // Its page leaves first.
  expect(onboarding.isLeaving).toBe(true);
  expect(planWindowResize).not.toHaveBeenCalledWith(widened);
  finishExit();
  await vi.waitFor(() => expect(workbench.displayedOpen).toBe(true));
  expect(planWindowResize).toHaveBeenCalledWith(widened);
  wrapper.unmount();
});

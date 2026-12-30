import { createPinia, setActivePinia } from "pinia";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_LOCALE_STORAGE_KEY, createAppI18n } from "@/app/i18n";
import { ToggleGroup } from "@/components/ui/toggle-group";
import { Select, SelectItem } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { DEFAULT_AUTO_APPROVAL_SETTINGS } from "@/shared/preferences";
import type { PineModelCatalog } from "@/shared/models";
import { createDefaultPineUserProfile } from "@/shared/userProfile";
import {
  COMPOSER_GLOW_STORAGE_KEY,
  STARTUP_ANIMATION_STORAGE_KEY,
  SIDEBAR_VIBRANCY_STORAGE_KEY,
  THEME_PREFERENCE_STORAGE_KEY,
  useAppearanceStore,
} from "@/stores/appearance";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";
import { useUserProfileStore } from "@/stores/userProfile";
import { useOnboardingStore } from "@/stores/onboarding";
import PinePreferencesDialog from "../PinePreferencesDialog.vue";

const passthroughStub = { template: "<div><slot /></div>" };
const modelPickerStub = {
  props: ["open", "purpose", "initialView"],
  emits: ["update:open"],
  template:
    '<div data-model-picker :data-open="open" :data-purpose="purpose" :data-view="initialView" />',
};
const setSidebarVibrancy = vi.fn().mockResolvedValue({ applied: true });
const getWebServiceStatus = vi.fn();
const setWebService = vi.fn();
const getUserProfile = vi.fn();
const setUserProfile = vi.fn().mockResolvedValue({ updated: true });
const getContextCompactionStrategy = vi.fn().mockResolvedValue("recommended");
const setContextCompactionStrategy = vi.fn().mockResolvedValue({
  updated: true,
});
const getContextCompactionRoute = vi.fn().mockResolvedValue("model");
const setContextCompactionRoute = vi.fn().mockResolvedValue({
  updated: true,
});
const getAutoApprovalSettings = vi
  .fn()
  .mockResolvedValue({ ...DEFAULT_AUTO_APPROVAL_SETTINGS });
const setAutoApprovalSettings = vi.fn((settings) => Promise.resolve(settings));
const getDiagnosticLogging = vi.fn().mockResolvedValue(false);
const setDiagnosticLogging = vi.fn(({ enabled }: { enabled: boolean }) =>
  Promise.resolve({ enabled }),
);

function installPineApi(platform: string | undefined): void {
  const pineWindow = window as unknown as {
    pine?: {
      platform: string;
      setSidebarVibrancy: typeof setSidebarVibrancy;
      getWebServiceStatus: typeof getWebServiceStatus;
      setWebService: typeof setWebService;
      getUserProfile: typeof getUserProfile;
      setUserProfile: typeof setUserProfile;
      getContextCompactionStrategy: typeof getContextCompactionStrategy;
      setContextCompactionStrategy: typeof setContextCompactionStrategy;
      getContextCompactionRoute: typeof getContextCompactionRoute;
      setContextCompactionRoute: typeof setContextCompactionRoute;
      getAutoApprovalSettings: typeof getAutoApprovalSettings;
      setAutoApprovalSettings: typeof setAutoApprovalSettings;
      getDiagnosticLogging: typeof getDiagnosticLogging;
      setDiagnosticLogging: typeof setDiagnosticLogging;
    };
  };
  if (platform === undefined) {
    delete pineWindow.pine;
    return;
  }
  pineWindow.pine = {
    platform,
    setSidebarVibrancy,
    getWebServiceStatus,
    setWebService,
    getUserProfile,
    setUserProfile,
    getContextCompactionStrategy,
    setContextCompactionStrategy,
    getContextCompactionRoute,
    setContextCompactionRoute,
    getAutoApprovalSettings,
    setAutoApprovalSettings,
    getDiagnosticLogging,
    setDiagnosticLogging,
  };
}

function mountDialog(options: { attachTo?: HTMLElement } = {}) {
  const pinia = createPinia();
  const i18n = createAppI18n("zh-CN");
  setActivePinia(pinia);

  const wrapper = mount(PinePreferencesDialog, {
    attachTo: options.attachTo,
    global: {
      plugins: [pinia, i18n],
      stubs: {
        ConnectionReportsSetting: true,
        MemoryEnabledSetting: true,
        ToolGroupSettings: {
          template:
            '<div data-testid="tool-groups"><slot name="web-status" /><slot name="web-action" /></div>',
        },
        Dialog: passthroughStub,
        DialogContent: passthroughStub,
        DialogDescription: passthroughStub,
        DialogHeader: passthroughStub,
        DialogTitle: passthroughStub,
        DialogTrigger: passthroughStub,
        // Covered by its own tests; its editor dialog would render inline here.
        ModelPickerDialog: modelPickerStub,
      },
    },
  });

  return { i18n, pinia, wrapper };
}

/** Switches the settings dialog to one of its left-rail categories. */
async function openSection(wrapper: VueWrapper, label: string): Promise<void> {
  const tab = wrapper
    .findAll('[data-testid="settings-menu-item"]')
    .find((candidate) => candidate.text().includes(label));
  if (!tab) throw new Error(`Missing preferences section: ${label}`);
  await tab.trigger("click");
  await flushPromises();
}

/** A section on the page, which holds every section at once. */
const sectionOf = (wrapper: VueWrapper, id: string) =>
  wrapper.get(`[data-settings-section="${id}"]`);

/** The group headings of a section. */
function groupsOnPage(wrapper: VueWrapper, id: string): string[] {
  return sectionOf(wrapper, id)
    .findAll('[data-slot="field-legend"]')
    .map((legend) => legend.text());
}

/** The groups the menu lists under the open section. */
function groupsInMenu(wrapper: VueWrapper): string[] {
  const { id } = wrapper.get(
    '[data-testid="settings-menu-item"][aria-current="true"]',
  ).element;
  return wrapper
    .findAll(`[aria-labelledby="${id}"] [data-testid="settings-menu-entry"]`)
    .map((entry) => entry.text());
}

/** The dropdown whose trigger is named by the element with this id. */
function selectLabelledBy(wrapper: VueWrapper, id: string) {
  const select = wrapper
    .findAllComponents(Select)
    .find((candidate) => candidate.find(`[aria-labelledby="${id}"]`).exists());
  if (!select) throw new Error(`Missing select: ${id}`);
  return select;
}

/** Closed dropdowns keep their options outside the document. */
function selectOption(wrapper: VueWrapper, value: string) {
  return wrapper
    .findAllComponents(SelectItem)
    .find((option) => option.props("value") === value);
}

describe("PinePreferencesDialog", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.classList.remove("sidebar-vibrancy");
    document.documentElement.lang = "zh-CN";
    setSidebarVibrancy.mockClear();
    getWebServiceStatus.mockClear();
    setWebService.mockClear();
    getUserProfile.mockReset();
    getUserProfile.mockResolvedValue({
      communicationStyle: "calm-professional",
      customInstructions: "",
      interactiveAnswersEnabled: true,
      interimAnswersEnabled: true,
      monetMode: false,
      nickname: "",
      personalDetails: "",
      technicalBackground: "general-user",
    });
    setUserProfile.mockClear();
    getContextCompactionStrategy.mockClear();
    setContextCompactionStrategy.mockClear();
    getContextCompactionRoute.mockClear();
    setContextCompactionRoute.mockClear();
    getAutoApprovalSettings
      .mockReset()
      .mockResolvedValue({ ...DEFAULT_AUTO_APPROVAL_SETTINGS });
    setAutoApprovalSettings
      .mockReset()
      .mockImplementation((settings) => Promise.resolve(settings));
    getDiagnosticLogging.mockReset().mockResolvedValue(false);
    setDiagnosticLogging
      .mockReset()
      .mockImplementation(({ enabled }) => Promise.resolve({ enabled }));
    getWebServiceStatus.mockResolvedValue({
      provider: "parallel",
      configured: { parallel: false, tinyfish: false },
    });
    setWebService.mockImplementation(({ provider }: { provider: string }) =>
      Promise.resolve({
        provider,
        configured: { parallel: true, tinyfish: provider === "tinyfish" },
      }),
    );
    installPineApi(undefined);
  });

  afterEach(() => {
    installPineApi(undefined);
  });

  it("offers remote control only where the window can host browser access", async () => {
    installPineApi("darwin");
    const sectionLabels = (wrapper: VueWrapper) =>
      wrapper
        .findAll('[data-testid="settings-menu-item"]')
        .map((item) => item.text());
    const withoutHost = mountDialog().wrapper;
    expect(sectionLabels(withoutHost)).not.toContain("远程控制");
    withoutHost.unmount();

    Object.assign(window.pine, {
      getWebServer: vi.fn().mockResolvedValue({ enabled: false, port: 9415 }),
    });
    const { wrapper } = mountDialog();
    expect(sectionLabels(wrapper)).toContain("远程控制");
    await openSection(wrapper, "远程控制");
    expect(
      wrapper.find('[data-testid="remote-control-settings"]').exists(),
    ).toBe(true);
    // Browser access does not live among the general settings.
    expect(
      sectionOf(wrapper, "general")
        .find('[data-testid="remote-control-settings"]')
        .exists(),
    ).toBe(false);
    wrapper.unmount();
  });

  it("shows the sections on the page in the menu's order", () => {
    installPineApi("darwin");
    Object.assign(window.pine, {
      getWebServer: vi.fn().mockResolvedValue({ enabled: false, port: 9415 }),
    });
    const { wrapper } = mountDialog();
    const { sections } = wrapper.vm as unknown as {
      sections: { id: string }[];
    };
    const inMenu = sections.map(({ id }) => id);
    const onPage = wrapper
      .findAll("[data-settings-section]")
      .map((section) => section.attributes("data-settings-section"));
    expect(onPage).toEqual(inMenu);
    expect(inMenu.slice(0, 6)).toEqual([
      "general",
      "appearance",
      "models",
      "agent",
      "personalization",
      "projects",
    ]);
    wrapper.unmount();
  });

  it("ends the section list with About", async () => {
    installPineApi("darwin");
    Object.assign(window.pine, {
      getWebServer: vi.fn().mockResolvedValue({ enabled: false, port: 9415 }),
    });
    const { wrapper } = mountDialog();
    const labels = wrapper
      .get("nav")
      .findAll('[data-testid="settings-menu-item"]')
      .map((item) => item.text());
    expect(labels.at(-1)).toBe("关于");
    await openSection(wrapper, "关于");
    expect(wrapper.find('[data-testid="pine-about"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("shows the WeChat group only where the desktop app offers it", async () => {
    installPineApi("darwin");
    Object.assign(window.pine, {
      getWebServer: vi.fn().mockResolvedValue({ enabled: false, port: 9415 }),
    });
    const withoutApi = mountDialog().wrapper;
    await openSection(withoutApi, "远程控制");
    expect(
      withoutApi.find('[data-testid="wechat-remote-settings"]').exists(),
    ).toBe(false);
    withoutApi.unmount();

    Object.assign(window.pine, {
      getWeChatRemote: vi.fn().mockResolvedValue({
        bound: false,
        paused: false,
        connection: "unbound",
        settings: {
          ceilingMode: "auto-approve",
          defaultMode: "auto-approve",
          allowHighRiskApprovals: false,
          allowFileSending: false,
        },
      }),
    });
    const { wrapper } = mountDialog();
    await openSection(wrapper, "远程控制");
    expect(
      wrapper.find('[data-testid="wechat-remote-settings"]').exists(),
    ).toBe(true);
    wrapper.unmount();
  });

  it("puts keep-awake first in Remote Control where the desktop app offers it", async () => {
    installPineApi("darwin");
    Object.assign(window.pine, {
      getWebServer: vi.fn().mockResolvedValue({ enabled: false, port: 9415 }),
    });
    const withoutApi = mountDialog().wrapper;
    await openSection(withoutApi, "远程控制");
    expect(
      withoutApi.find('[data-testid="remote-keep-awake-settings"]').exists(),
    ).toBe(false);
    withoutApi.unmount();

    Object.assign(window.pine, {
      getRemoteKeepAwake: vi
        .fn()
        .mockResolvedValue({ enabled: false, remoteOn: false }),
    });
    const { wrapper } = mountDialog();
    await openSection(wrapper, "远程控制");
    const keepAwake = wrapper.find(
      '[data-testid="remote-keep-awake-settings"]',
    );
    const browser = wrapper.find('[data-testid="remote-control-settings"]');
    expect(keepAwake.exists()).toBe(true);
    expect(
      keepAwake.element.compareDocumentPosition(browser.element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    wrapper.unmount();
  });

  it("offers the quick composer's capture only on a Mac", async () => {
    const desktopSwitches = {
      get: vi.fn().mockResolvedValue(true),
      set: vi.fn(),
      onChanged: vi.fn(() => () => undefined),
    };
    for (const [platform, offered] of [
      ["darwin", true],
      ["win32", false],
    ] as const) {
      installPineApi(platform);
      Object.assign(window.pine, { desktopSwitches });
      const { wrapper } = mountDialog();
      await openSection(wrapper, "通用");
      const toggle = wrapper.find(
        '[data-testid="pine-quickComposerCapture-toggle"]',
      );
      expect(toggle.exists()).toBe(offered);
      await wrapper
        .get('[data-testid="pine-preferences-search"]')
        .setValue("附带当前应用");
      expect(
        wrapper.findAll('[data-slot="settings-search-result"]'),
      ).toHaveLength(offered ? 1 : 0);
      wrapper.unmount();
    }
  });

  it("offers keeping awake for agents where the desktop app has it", async () => {
    for (const offered of [true, false]) {
      installPineApi("linux");
      if (offered)
        Object.assign(window.pine, {
          desktopSwitches: {
            get: () => Promise.resolve(true),
            set: vi.fn(),
            onChanged: () => () => undefined,
          },
        });
      const { wrapper } = mountDialog();
      await openSection(wrapper, "通用");
      expect(
        wrapper
          .find('[data-testid="pine-keepAwakeWhileWorking-toggle"]')
          .exists(),
      ).toBe(offered);
      await wrapper
        .get('[data-testid="pine-preferences-search"]')
        .setValue("智能体工作时保持");
      expect(
        wrapper.findAll('[data-slot="settings-search-result"]'),
      ).toHaveLength(offered ? 1 : 0);
      wrapper.unmount();
    }
  });

  it("shows the section list and one section at a time on a phone", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query === "(width < 40rem)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    try {
      installPineApi("darwin");
      const { pinia, wrapper } = mountDialog();
      vi.spyOn(useModelsStore(pinia), "load").mockResolvedValue(undefined);
      const nav = () => wrapper.get("nav").element as HTMLElement;
      expect(nav().style.display).toBe("");
      expect(
        wrapper.find('[data-testid="pine-preferences-back"]').exists(),
      ).toBe(false);

      await openSection(wrapper, "通用");
      expect(nav().style.display).toBe("none");
      expect(wrapper.text()).toContain("语言");
      // A phone's conversation has no wheels to swipe for.
      expect(wrapper.text()).not.toContain("滑动手势");

      await wrapper
        .get('[data-testid="pine-preferences-back"]')
        .trigger("click");
      expect(nav().style.display).toBe("");

      // Shortcuts that name a section go straight to it.
      (wrapper.vm as unknown as { open(section: string): void }).open(
        "projects",
      );
      await flushPromises();
      expect(nav().style.display).toBe("none");
      expect(
        wrapper.find('[data-testid="pine-preferences-back"]').exists(),
      ).toBe(true);
      wrapper.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("opens at the section a caller asks for", async () => {
    installPineApi("darwin");
    const { pinia, wrapper } = mountDialog();
    // Opening reloads models; the catalog is not what this test covers.
    vi.spyOn(useModelsStore(pinia), "load").mockResolvedValue(undefined);
    const current = () =>
      wrapper
        .get('[data-testid="settings-menu-item"][aria-current="true"]')
        .text();

    (wrapper.vm as unknown as { open(section: string): void }).open("projects");
    await flushPromises();
    expect(current()).toContain("项目管理");

    (wrapper.vm as unknown as { open(section: string): void }).open("general");
    await flushPromises();
    expect(current()).toContain("通用");
  });

  it("branches each section's groups off it and marks the one picked", async () => {
    installPineApi("darwin");
    const { wrapper } = mountDialog();
    const entries = () =>
      wrapper.findAll('[data-testid="settings-menu-entry"]');
    const current = () => wrapper.get('[aria-current="location"]').text();
    await openSection(wrapper, "通用");
    // Opened at its top, a section is marked itself.
    expect(wrapper.find('[aria-current="location"]').exists()).toBe(false);

    const reading = entries().find((entry) => entry.text() === "阅读");
    await reading?.trigger("click");
    await flushPromises();
    expect(
      wrapper
        .get('[data-testid="settings-menu-item"][aria-current="true"]')
        .text(),
    ).toBe("外观");
    expect(current()).toBe("阅读");

    // The menu lists every group its section shows, and no other.
    for (const [id, label] of [
      ["general", "通用"],
      ["appearance", "外观"],
      ["models", "模型"],
      ["agent", "智能体"],
      ["about", "关于"],
    ]) {
      await openSection(wrapper, label);
      expect(groupsInMenu(wrapper)).toEqual(groupsOnPage(wrapper, id));
    }
    wrapper.unmount();
  });

  it("lists the groups Octavo has for the account and an old key", async () => {
    installPineApi("darwin");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "Octavo");
    const expectGroups = async (groups: string[]) => {
      await flushPromises();
      expect(groupsOnPage(wrapper, "octavo")).toEqual(groups);
      expect(groupsInMenu(wrapper)).toEqual(groups);
    };
    const account = useAldineAccountStore();
    account.status = { state: "signed-out" };
    await expectGroups(["Aldine 账户", "偏好设置"]);

    account.status = { state: "signed-in" };
    account.usageProblem = null;
    await expectGroups([
      "Aldine 账户",
      "套餐",
      "用量包",
      "可用模型",
      "偏好设置",
    ]);

    // An Octavo that tells no credits sells none.
    account.usage = { plan: "free", windows: [], subscription: null };
    await expectGroups(["Aldine 账户", "套餐", "可用模型", "偏好设置"]);

    useModelsStore().catalog = {
      hasRetiredOctavoKey: true,
      providers: [],
      models: [],
      imageModels: [],
      videoModels: [],
      decisionsModels: [],
      selection: null,
      imageSelection: null,
      videoSelection: null,
    } as unknown as PineModelCatalog;
    await expectGroups(["Aldine 账户", "套餐", "可用模型", "偏好设置", "密钥"]);
    wrapper.unmount();
  });

  it("finds a setting from the search box and opens its section", async () => {
    installPineApi("darwin");
    const { wrapper } = mountDialog();
    const search = wrapper.get<HTMLInputElement>(
      '[data-testid="pine-preferences-search"]',
    );
    const results = () =>
      wrapper
        .findAll('[data-slot="settings-search-result"]')
        .map((result) => result.text());

    await search.setValue("沉浸");
    expect(results()).toEqual([]);
    expect(wrapper.get("nav").text()).toContain("没有匹配的设置");

    await search.setValue("上下文压缩策略");
    expect(results()[0]).toContain("智能体");
    await search.trigger("keydown", { key: "Enter", isComposing: true });
    expect(wrapper.find('[data-testid="tool-groups"]').exists()).toBe(false);
    await search.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(wrapper.find('[data-testid="tool-groups"]').exists()).toBe(true);

    await wrapper.get('[aria-label="清除搜索"]').trigger("click");
    expect(search.element.value).toBe("");
    expect(
      wrapper
        .get('[data-testid="settings-menu-item"][aria-current="true"]')
        .text(),
    ).toBe("智能体");
    wrapper.unmount();
  });

  it("turns swipe gestures off, which the search finds", async () => {
    installPineApi("darwin");
    const { wrapper } = mountDialog();
    await wrapper
      .get('[data-testid="pine-preferences-search"]')
      .setValue("滑动手势");
    expect(
      wrapper.get('[data-slot="settings-search-result"]').text(),
    ).toContain("通用");
    const toggle = () =>
      wrapper.get('[data-testid="pine-swipe-gestures-toggle"]');
    expect(toggle().attributes("aria-checked")).toBe("true");
    await toggle().trigger("click");
    expect(toggle().attributes("aria-checked")).toBe("false");
    expect(useAppearanceStore().swipeGestures).toBe(false);
    useAppearanceStore().setSwipeGestures(true);
    wrapper.unmount();
  });

  it("runs the setup assistant again in place of the settings", async () => {
    installPineApi("darwin");
    Object.assign(window.pine, {
      getModelCatalog: vi.fn().mockReturnValue(new Promise(() => undefined)),
    });
    const { wrapper } = mountDialog();
    wrapper.vm.open();
    await flushPromises();
    const isOpen = () => wrapper.find("div").attributes("open");
    expect(isOpen()).toBe("true");
    await wrapper
      .get('[data-testid="pine-setup-assistant-run"]')
      .trigger("click");
    expect(useOnboardingStore().isOpen).toBe(true);
    expect(isOpen()).toBe("false");
    wrapper.unmount();
  });

  it("leaves settings this platform lacks out of the search", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await wrapper
      .get('[data-testid="pine-preferences-search"]')
      .setValue("微信");
    expect(
      wrapper.findAll('[data-slot="settings-search-result"]'),
    ).toHaveLength(0);
    wrapper.unmount();
  });

  it("keeps every section on one page and builds each as it is reached", async () => {
    const observers = new Map<Element, () => void>();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          private callback: (entries: { isIntersecting: boolean }[]) => void,
        ) {}
        observe(element: Element) {
          observers.set(element, () =>
            this.callback([{ isIntersecting: true }]),
          );
        }
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      installPineApi("darwin");
      const { wrapper } = mountDialog();
      await flushPromises();
      expect(
        wrapper
          .findAll('[data-slot="settings-section-title"]')
          .map((title) => title.text()),
      ).toEqual(
        wrapper
          .findAll('[data-testid="settings-menu-item"]')
          .map((item) => item.text()),
      );
      const isBuilt = (id: string) =>
        sectionOf(wrapper, id).find('[data-slot="field-set"]').exists();
      expect(isBuilt("general")).toBe(true);
      expect(isBuilt("appearance")).toBe(false);
      expect(isBuilt("about")).toBe(false);

      observers.get(sectionOf(wrapper, "appearance").element)?.();
      await flushPromises();
      expect(isBuilt("appearance")).toBe(true);
      expect(isBuilt("about")).toBe(false);

      // Picked in the menu, a section is there at once; the others stay.
      await openSection(wrapper, "关于");
      expect(isBuilt("about")).toBe(true);
      expect(isBuilt("general")).toBe(true);
      expect(isBuilt("agent")).toBe(false);
      wrapper.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("marks the section and group being read as the page scrolls", async () => {
    installPineApi("darwin");
    const { wrapper } = mountDialog({ attachTo: document.body });
    await openSection(wrapper, "外观");
    await openSection(wrapper, "通用");
    const viewport = wrapper.get(
      "[data-preferences-section-scroll] > [data-slot=scroll-area-viewport]",
    ).element as HTMLElement;
    Object.defineProperties(viewport, {
      scrollHeight: { configurable: true, value: 5000 },
      clientHeight: { configurable: true, value: 500 },
    });
    const place = (element: Element | undefined, top: number) =>
      vi
        .spyOn(element as HTMLElement, "getBoundingClientRect")
        .mockImplementation(
          () => ({ top: top - viewport.scrollTop }) as DOMRect,
        );
    wrapper
      .findAll('[data-slot="settings-section-title"]')
      .forEach((title, index) => place(title.element, 24 + index * 400));
    for (const [id, top] of [
      ["general", 100],
      ["appearance", 500],
    ] as const)
      sectionOf(wrapper, id)
        .findAll('[data-slot="field-legend"]')
        .forEach((legend, index) => place(legend.element, top + index * 80));
    const marked = () =>
      wrapper.findAll("nav [aria-current]").map((row) => row.text());
    const scrollTo = async (top: number) => {
      viewport.scrollTop = top;
      viewport.dispatchEvent(new Event("scroll"));
      await flushPromises();
    };

    // What was picked stays marked until the user scrolls.
    await scrollTo(560);
    expect(marked()).toEqual(["通用"]);
    viewport.dispatchEvent(new Event("wheel", { bubbles: true }));
    await scrollTo(561);
    expect(marked()).toEqual(["外观", "阅读"]);
    await scrollTo(80);
    expect(marked()).toEqual(["通用", "界面"]);
    await scrollTo(0);
    expect(marked()).toEqual(["通用"]);
    wrapper.unmount();
  });

  it("starts each section at its top on a phone", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query === "(width < 40rem)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    try {
      installPineApi("darwin");
      const { wrapper } = mountDialog();
      const viewport = () =>
        wrapper.get(
          "[data-preferences-section-scroll] > [data-slot=scroll-area-viewport]",
        ).element as HTMLElement;
      await openSection(wrapper, "通用");
      expect(wrapper.findAll("[data-settings-section]")).toHaveLength(1);
      viewport().scrollTop = 240;
      await openSection(wrapper, "外观");
      expect(viewport().scrollTop).toBe(0);
      expect(wrapper.findAll("[data-settings-section]")).toHaveLength(1);
      wrapper.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("places the decisions model after the video model and uses a help tooltip for automatic approval", async () => {
    installPineApi("darwin");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "模型");
    const modelLabels = wrapper
      .findAll('[data-slot="field-label"]')
      .map((label) => label.text());
    expect(modelLabels.indexOf("Decisions 初筛模型")).toBe(
      modelLabels.indexOf("视频生成模型") + 1,
    );
    await openSection(wrapper, "智能体");
    const labels = wrapper
      .findAll('[data-slot="field-label"]')
      .map((label) => label.text());
    expect(labels.indexOf("上下文压缩策略")).toBeGreaterThan(
      labels.indexOf("自动审批路径"),
    );
    expect(wrapper.find('[aria-label="关于自动审批路径"]').exists()).toBe(true);
    expect(wrapper.find("#pine-decisions-model").exists()).toBe(false);
    expect(
      wrapper.find('[data-testid="pine-decisions-threshold-slider"]').exists(),
    ).toBe(false);
  });

  it("places diagnostic logging description in a help tooltip", async () => {
    const { wrapper } = mountDialog();
    await openSection(wrapper, "通用");
    const help = wrapper.get('[aria-label="关于诊断日志"]');
    expect(help.attributes("type")).toBe("button");
    expect(wrapper.find("#pine-diagnostic-logging-description").exists()).toBe(
      false,
    );
    expect(
      wrapper
        .get('[data-testid="pine-diagnostic-logging-toggle"]')
        .attributes("aria-describedby"),
    ).toBeUndefined();
    expect(wrapper.text()).not.toContain("记录本机错误和睡眠恢复事件");
    await help.trigger("focus");
    await flushPromises();
    expect(
      document.querySelector('[data-slot="tooltip-content"]')?.textContent,
    ).toContain("记录本机错误和睡眠恢复事件，便于排查故障。");
    wrapper.unmount();
  });

  it("shows the selected utility model name", async () => {
    const { pinia, wrapper } = mountDialog();
    const catalog: PineModelCatalog = {
      models: [
        {
          api: "test",
          contextWindow: 128_000,
          id: "glm-4.5-air",
          input: ["text"],
          maxTokens: 8_192,
          name: "GLM 4.5 Air",
          providerId: "zai",
          providerName: "Z.AI",
          reasoning: false,
          supportedThinkingLevels: ["off"],
        },
      ],
      providers: [],
      utilitySelection: { modelId: "glm-4.5-air", providerId: "zai" },
    };

    useModelsStore(pinia).catalog = catalog;
    await openSection(wrapper, "模型");
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("GLM 4.5 Air");
    expect(wrapper.text()).not.toContain("未选择任何模型");
  });

  it("tells a model in use without a pick from the same one picked", async () => {
    const { pinia, wrapper } = mountDialog();
    const glm = { modelId: "glm-4.5-air", providerId: "zai" };
    const catalog: PineModelCatalog = {
      models: [
        {
          api: "test",
          contextWindow: 128_000,
          id: "glm-4.5-air",
          input: ["text"],
          maxTokens: 8_192,
          name: "GLM 4.5 Air",
          providerId: "zai",
          providerName: "Z.AI",
          reasoning: false,
          supportedThinkingLevels: ["off"],
        },
      ],
      providers: [],
      utilitySelection: { ...glm, automatic: "session" },
      approvalSelection: glm,
      promptRewriteSelection: { ...glm, automatic: "octavo" },
    };
    const row = (work: string) => {
      const title = wrapper.get(`#pine-${work}-model-setting`);
      const badge = title.find('[data-testid="automatic-model"]');
      const summary = title.element.parentElement?.querySelector(
        '[data-slot="field-description"]',
      );
      return [badge.exists() && badge.text(), summary?.textContent?.trim()];
    };

    useModelsStore(pinia).catalog = catalog;
    await openSection(wrapper, "模型");
    await wrapper.vm.$nextTick();

    expect(row("utility")).toEqual(["跟随新会话", "GLM 4.5 Air"]);
    expect(row("approval")).toEqual([false, "GLM 4.5 Air"]);
    expect(row("prompt-rewrite")).toEqual(["Octavo 推荐", "GLM 4.5 Air"]);
    expect(row("live-translation")).toEqual(["跟随标题生成", "GLM 4.5 Air"]);
  });

  it("shows the default model and clears it back to not specified", async () => {
    const { pinia, wrapper } = mountDialog();
    const store = useModelsStore(pinia);
    const selectDefaultModel = vi
      .spyOn(store, "selectDefaultModel")
      .mockResolvedValue();
    store.catalog = {
      models: [
        {
          api: "test",
          contextWindow: 128_000,
          id: "glm-4.5-air",
          input: ["text"],
          maxTokens: 8_192,
          name: "GLM 4.5 Air",
          providerId: "zai",
          providerName: "Z.AI",
          reasoning: false,
          supportedThinkingLevels: ["off"],
        },
      ],
      providers: [],
      defaultSelection: { modelId: "glm-4.5-air", providerId: "zai" },
    };
    await openSection(wrapper, "模型");
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("默认模型");
    expect(wrapper.text()).toContain("GLM 4.5 Air");
    expect(wrapper.text()).toContain("每个新会话都使用这个模型");

    await wrapper
      .get('[data-testid="pine-default-model-clear-button"]')
      .trigger("click");

    expect(selectDefaultModel).toHaveBeenCalledWith(null);
  });

  it("shows no default model as not specified", async () => {
    const { wrapper } = mountDialog();
    await openSection(wrapper, "模型");

    expect(wrapper.text()).toContain("新会话沿用你上次为新会话选择的模型");
    expect(
      wrapper.find('[data-testid="pine-default-model-clear-button"]').exists(),
    ).toBe(false);
    const picker = wrapper
      .findAll("[data-model-picker]")
      .find((candidate) => candidate.attributes("data-purpose") === "default");
    await wrapper
      .get('[data-testid="pine-default-model-button"]')
      .trigger("click");
    expect(picker?.attributes("data-open")).toBe("true");
  });

  it("shows the configured image model and opens the image picker", async () => {
    const { pinia, wrapper } = mountDialog();
    const imageModel = {
      acceptsImageInput: true,
      id: "google/gemini-3-pro-image",
      name: "Google: Nano Banana Pro",
      providerId: "openrouter",
      providerName: "OpenRouter",
      returnsText: true,
    };
    useModelsStore(pinia).catalog = {
      imageModels: [imageModel],
      imageSelection: {
        modelId: imageModel.id,
        providerId: imageModel.providerId,
      },
      models: [],
      providers: [
        {
          authMethods: [{ label: "API key", type: "api_key" }],
          configured: true,
          id: "openrouter",
          modelCount: 0,
          name: "OpenRouter",
        },
      ],
    };

    await openSection(wrapper, "模型");

    expect(wrapper.text()).toContain(imageModel.name);
    expect(wrapper.text()).not.toContain("添加 OpenRouter 的 API 密钥");

    const picker = wrapper
      .findAll("[data-model-picker]")
      .find((candidate) => candidate.attributes("data-purpose") === "image");
    expect(picker?.attributes("data-open")).toBe("false");

    await wrapper
      .get('[data-testid="pine-image-model-button"]')
      .trigger("click");

    expect(picker?.attributes("data-open")).toBe("true");
  });

  it("points at OpenRouter when no image model can be picked yet", async () => {
    const { pinia, wrapper } = mountDialog();
    useModelsStore(pinia).catalog = {
      imageModels: [
        {
          acceptsImageInput: false,
          id: "black-forest-labs/flux.2-pro",
          name: "FLUX.2 Pro",
          providerId: "openrouter",
          providerName: "OpenRouter",
          returnsText: false,
        },
      ],
      models: [],
      providers: [],
    };

    await openSection(wrapper, "模型");

    expect(wrapper.text()).toContain(
      "添加 OpenRouter 的 API 密钥，或登录 OpenAI Codex",
    );
    await wrapper
      .get('[data-testid="pine-image-manage-providers-link"]')
      .trigger("click");
    const picker = wrapper
      .findAll("[data-model-picker]")
      .find((candidate) => candidate.attributes("data-purpose") === "image");
    expect(picker?.attributes("data-open")).toBe("true");
    expect(picker?.attributes("data-view")).toBe("providers");
  });

  it("explains the ChatGPT subscription source once it is picked", async () => {
    const { pinia, wrapper } = mountDialog();
    useModelsStore(pinia).catalog = {
      imageModels: [
        {
          acceptsImageInput: true,
          available: true,
          id: "chatgpt-image",
          name: "GPT Image",
          providerId: "openai-codex-images",
          providerName: "ChatGPT",
          returnsText: false,
          usesSubscription: true,
        },
      ],
      imageSelection: {
        modelId: "chatgpt-image",
        providerId: "openai-codex-images",
      },
      models: [],
      providers: [
        {
          authMethods: [{ label: "ChatGPT", type: "oauth" }],
          configured: true,
          id: "openai-codex",
          modelCount: 0,
          name: "OpenAI Codex",
        },
      ],
    };

    await openSection(wrapper, "模型");

    expect(wrapper.text()).toContain("使用 ChatGPT 订阅里的 GPT Image");
    expect(wrapper.text()).toContain("Codex 用量");
  });

  it("has the memory switch in the Agent section", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    expect(wrapper.find("memory-enabled-setting-stub").exists()).toBe(false);
    await openSection(wrapper, "智能体");
    expect(wrapper.find("memory-enabled-setting-stub").exists()).toBe(true);
  });

  it("splits the Agent section into harness features and tools", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "智能体");
    expect(groupsOnPage(wrapper, "agent")).toEqual(["行为", "工具"]);
    const sets = sectionOf(wrapper, "agent").findAll("fieldset");
    // Approval and compaction sit directly under harness features.
    expect(sets[0].text()).toContain("向 AI 提供大致位置");
    expect(sets[0].text()).toContain("上下文压缩策略");
    expect(
      sets[0].find('[data-testid="pine-auto-approval-settings"]').exists(),
    ).toBe(true);
    expect(sets[0].find('[data-testid="tool-groups"]').exists()).toBe(false);
    const tools = sets[1];
    expect(tools.text()).toContain("默认全部开启");
    // The service lives in the web search row, as a plain status
    // sentence and one button, with no separate row or badge.
    const toolList = tools.get('[data-testid="tool-groups"]');
    expect(toolList.get('[data-testid="pine-web-service-status"]').text()).toBe(
      "需添加 API 密钥才能使用。",
    );
    expect(
      toolList.find('[data-testid="pine-web-service-button"]').exists(),
    ).toBe(true);
    expect(tools.text()).not.toContain("未配置");

    // Signed in to Aldine Account, search works without an own key.
    useAldineAccountStore().status = { state: "signed-in" };
    await flushPromises();
    expect(toolList.get('[data-testid="pine-web-service-status"]').text()).toBe(
      "正在使用 Octavo by Aldine。",
    );
  });

  it("leaves Octavo out where there is neither an account nor a key", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "Octavo");
    const page = () => wrapper.find('[data-testid="octavo-settings"]');
    expect(page().exists()).toBe(true);
    useAldineAccountStore().status = { state: "unavailable" };
    await flushPromises();
    expect(page().exists()).toBe(false);
    await expect(openSection(wrapper, "Octavo")).rejects.toThrow("Missing");
  });

  it("sets up web search from its row", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "智能体");

    await wrapper
      .get('[data-testid="pine-web-service-button"]')
      .trigger("click");
    const save = () => wrapper.get("form:not([data-testid])").trigger("submit");
    await save();
    expect(setWebService).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("可在 parallel.ai 获取密钥。");
    await wrapper.get('input[type="password"]').setValue("parallel-secret");
    await save();

    await vi.waitFor(() =>
      expect(setWebService).toHaveBeenCalledWith({
        provider: "parallel",
        apiKey: "parallel-secret",
      }),
    );
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain("正在使用 Parallel。"),
    );
    expect(wrapper.get('[data-testid="pine-web-service-button"]').text()).toBe(
      "更改",
    );
  });

  it("switches to a web service that already has a key without asking for it", async () => {
    installPineApi("linux");
    getWebServiceStatus.mockResolvedValue({
      provider: "parallel",
      configured: { parallel: true, tinyfish: true },
    });
    const { wrapper } = mountDialog();
    await openSection(wrapper, "智能体");
    await wrapper
      .get('[data-testid="pine-web-service-button"]')
      .trigger("click");
    await wrapper.get('input[type="password"]').setValue("for-parallel");
    selectLabelledBy(wrapper, "pine-web-service-provider").vm.$emit(
      "update:modelValue",
      "tinyfish",
    );
    await flushPromises();
    const input = wrapper.get<HTMLInputElement>('input[type="password"]');
    expect(input.element.value).toBe("");
    expect(input.attributes("placeholder")).toBe("已添加密钥，留空则保留");
    await wrapper.get("form:not([data-testid])").trigger("submit");
    await vi.waitFor(() =>
      expect(setWebService).toHaveBeenCalledWith({ provider: "tinyfish" }),
    );
  });

  it("switches between an own key and Octavo while signed in", async () => {
    installPineApi("linux");
    const configured = { parallel: true, tinyfish: false };
    getWebServiceStatus.mockResolvedValue({ provider: "parallel", configured });
    setWebService.mockImplementation(({ provider }: { provider: string }) =>
      Promise.resolve({ provider, configured }),
    );
    const { wrapper } = mountDialog();
    const account = useAldineAccountStore();
    account.status = { state: "signed-out" };
    await openSection(wrapper, "智能体");
    const open = () =>
      wrapper.get('[data-testid="pine-web-service-button"]').trigger("click");
    const statusText = () =>
      wrapper.get('[data-testid="pine-web-service-status"]').text();
    await open();
    expect(selectOption(wrapper, "octavo")?.props("disabled")).toBe(true);
    expect(
      wrapper.find('[data-testid="pine-web-octavo-sign-in"]').exists(),
    ).toBe(true);

    account.status = { state: "signed-in" };
    await flushPromises();
    expect(statusText()).toBe("正在使用 Parallel。");
    expect(selectOption(wrapper, "octavo")?.props("disabled")).toBe(false);
    selectLabelledBy(wrapper, "pine-web-service-provider").vm.$emit(
      "update:modelValue",
      "octavo",
    );
    await flushPromises();
    expect(wrapper.find('input[type="password"]').exists()).toBe(false);
    await wrapper.get("form:not([data-testid])").trigger("submit");
    await vi.waitFor(() =>
      expect(statusText()).toBe("正在使用 Octavo by Aldine。"),
    );
    expect(setWebService).toHaveBeenCalledWith({ provider: "octavo" });

    // Signed out, it asks for the sign-in rather than using the key.
    account.status = { state: "signed-out" };
    await flushPromises();
    expect(statusText()).toContain("登录 Aldine 账户");
    await open();
    selectLabelledBy(wrapper, "pine-web-service-provider").vm.$emit(
      "update:modelValue",
      "parallel",
    );
    await flushPromises();
    await wrapper.get("form:not([data-testid])").trigger("submit");
    await vi.waitFor(() => expect(statusText()).toBe("正在使用 Parallel。"));
  });

  it("has no Octavo among the web services where there are no accounts", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    useAldineAccountStore().status = { state: "unavailable" };
    await openSection(wrapper, "智能体");
    await wrapper
      .get('[data-testid="pine-web-service-button"]')
      .trigger("click");
    expect(selectOption(wrapper, "parallel")).toBeDefined();
    expect(selectOption(wrapper, "octavo")).toBeUndefined();
  });

  it("opens the shared model picker in utility mode", async () => {
    const { wrapper } = mountDialog();
    await openSection(wrapper, "模型");
    const picker = wrapper
      .findAll("[data-model-picker]")
      .find((candidate) => candidate.attributes("data-purpose") === "utility");

    expect(picker?.attributes("data-open")).toBe("false");

    await wrapper
      .get('[data-testid="pine-utility-model-button"]')
      .trigger("click");

    expect(picker?.attributes("data-open")).toBe("true");
  });

  it.each([true, false])(
    "edits interactive answers as an Agent switch (saved value: %s)",
    async (enabled) => {
      installPineApi("linux");
      getUserProfile.mockResolvedValue({
        ...createDefaultPineUserProfile(),
        interactiveAnswersEnabled: enabled,
        nickname: "Existing user",
      });
      const { wrapper } = mountDialog();
      await openSection(wrapper, "自定义");
      expect(wrapper.text()).not.toContain("交互式回答");
      expect(
        wrapper
          .find('[data-testid="pine-interactive-answers-toggle"]')
          .exists(),
      ).toBe(false);
      await openSection(wrapper, "智能体");
      const toggle = wrapper.get(
        '[data-testid="pine-interactive-answers-toggle"]',
      );
      expect(toggle.attributes("role")).toBe("switch");
      expect(toggle.attributes("aria-checked")).toBe(String(enabled));
      // Like every other switch, it shows no On/Off text beside it.
      expect(toggle.element.previousElementSibling?.tagName).not.toBe("SPAN");
      expect(wrapper.text()).not.toContain("丰富");
      expect(wrapper.text()).not.toContain("简洁");
      await toggle.trigger("click");
      expect(toggle.attributes("aria-checked")).toBe(String(!enabled));
      await vi.waitFor(() =>
        expect(setUserProfile).toHaveBeenCalledWith(
          expect.objectContaining({
            interactiveAnswersEnabled: !enabled,
            nickname: "Existing user",
          }),
        ),
      );
      wrapper.unmount();
    },
  );

  it.each([true, false])(
    "edits interim answers as an Agent switch (saved value: %s)",
    async (enabled) => {
      installPineApi("linux");
      getUserProfile.mockResolvedValue({
        ...createDefaultPineUserProfile(),
        interimAnswersEnabled: enabled,
        nickname: "Existing user",
      });
      const { wrapper } = mountDialog();
      await openSection(wrapper, "自定义");
      expect(
        wrapper.find('[data-testid="pine-interim-answers-toggle"]').exists(),
      ).toBe(false);
      await openSection(wrapper, "智能体");
      expect(wrapper.text()).toContain("中途回答");
      const toggle = wrapper.get('[data-testid="pine-interim-answers-toggle"]');
      expect(toggle.attributes("role")).toBe("switch");
      expect(toggle.attributes("aria-checked")).toBe(String(enabled));
      await toggle.trigger("click");
      expect(toggle.attributes("aria-checked")).toBe(String(!enabled));
      await vi.waitFor(() =>
        expect(setUserProfile).toHaveBeenCalledWith(
          expect.objectContaining({
            interactiveAnswersEnabled: true,
            interimAnswersEnabled: !enabled,
            nickname: "Existing user",
          }),
        ),
      );
      wrapper.unmount();
    },
  );

  it("edits the user profile inline in the personalization section", async () => {
    installPineApi("linux");
    getUserProfile.mockResolvedValue({
      ...createDefaultPineUserProfile(),
      nickname: "Loaded nickname",
    });
    const { wrapper } = mountDialog();
    await openSection(wrapper, "自定义");

    const form = wrapper.get('[data-testid="pine-user-profile-form"]');
    const nickname = form.get("#pine-user-profile-nickname");
    await vi.waitFor(() =>
      expect((nickname.element as HTMLInputElement).value).toBe(
        "Loaded nickname",
      ),
    );

    expect(form.find('button[type="submit"]').exists()).toBe(false);

    const [styleGroup, backgroundGroup, workStyleGroup] = [
      "pine-user-profile-style-label",
      "pine-user-profile-background-label",
      "pine-user-profile-work-style-label",
    ].map((id) =>
      wrapper.getComponent<typeof ToggleGroup>(`[aria-labelledby="${id}"]`),
    );

    // Neutral is the default style.
    expect(styleGroup.props("modelValue")).toBe("neutral");
    expect(backgroundGroup.props("modelValue")).toBe("general-user");
    // Full takeover is the default work style.
    expect(workStyleGroup.props("modelValue")).toBe("takeover");
    expect(wrapper.text()).toContain("无需另开文件对照");

    await nickname.setValue("  小 Pine  ");
    await form
      .get("#pine-user-profile-details")
      .setValue("正在学习桌面应用开发");
    await form
      .get("#pine-user-profile-instructions")
      .setValue("先给出结论，再解释关键原因。");
    styleGroup.vm.$emit("update:modelValue", "calm-professional");
    backgroundGroup.vm.$emit("update:modelValue", "professional-user");
    workStyleGroup.vm.$emit("update:modelValue", "collaborate");
    await wrapper.vm.$nextTick();

    await vi.waitFor(() =>
      expect(setUserProfile).toHaveBeenCalledWith({
        communicationStyle: "calm-professional",
        customInstructions: "先给出结论，再解释关键原因。",
        customPronouns: "",
        interactiveAnswersEnabled: true,
        interimAnswersEnabled: true,
        monetMode: false,
        nickname: "小 Pine",
        personalDetails: "正在学习桌面应用开发",
        pronouns: "unspecified",
        technicalBackground: "professional-user",
        workStyle: "collaborate",
      }),
    );

    await vi.waitFor(() =>
      expect((nickname.element as HTMLInputElement).value).toBe("小 Pine"),
    );
  });

  function pronounsSelect(wrapper: VueWrapper) {
    const select = wrapper
      .findAllComponents(Select)
      .find((candidate) =>
        candidate
          .find('[data-testid="pine-user-profile-pronouns-select"]')
          .exists(),
      );
    if (!select) throw new Error("Missing pronouns select");
    return select;
  }

  it("shows a profile saved elsewhere while the settings were closed", async () => {
    installPineApi("linux");
    getUserProfile.mockResolvedValue(createDefaultPineUserProfile());
    const { wrapper } = mountDialog();
    const store = useUserProfileStore();
    await vi.waitFor(() => expect(store.isLoaded).toBe(true));
    await flushPromises();

    await store.save({
      ...createDefaultPineUserProfile(),
      workStyle: "collaborate",
    });
    await flushPromises();
    setUserProfile.mockClear();
    await openSection(wrapper, "自定义");

    expect(
      wrapper
        .getComponent<typeof ToggleGroup>(
          '[aria-labelledby="pine-user-profile-work-style-label"]',
        )
        .props("modelValue"),
    ).toBe("collaborate");
    expect(setUserProfile).not.toHaveBeenCalled();
  });

  it("puts the name field first in the user profile", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "自定义");

    const fields = wrapper
      .get('[data-testid="pine-user-profile-form"]')
      .findAll('[data-slot="field"]');
    expect(fields[0]?.find("#pine-user-profile-nickname").exists()).toBe(true);
    expect(wrapper.text()).not.toContain("Aldine");
  });

  it("edits pronouns in the user profile", async () => {
    installPineApi("linux");
    // The default mock is a profile saved before pronouns existed.
    const { wrapper } = mountDialog();
    await openSection(wrapper, "自定义");
    const customInput = "#pine-user-profile-custom-pronouns";
    const select = pronounsSelect(wrapper);

    // The pronouns select sits inside the nickname field and keeps its own
    // accessible name.
    expect(wrapper.text()).toContain("称呼");
    expect(wrapper.text()).not.toContain("人称代词");
    expect(
      wrapper
        .get('[data-testid="pine-user-profile-address"]')
        .find('[data-testid="pine-user-profile-pronouns-select"]')
        .attributes("aria-label"),
    ).toBe("人称代词");
    expect(select.props("modelValue")).toBe("unspecified");
    expect(wrapper.find(customInput).exists()).toBe(false);

    select.vm.$emit("update:modelValue", "she");
    await wrapper.vm.$nextTick();
    await vi.waitFor(() =>
      expect(setUserProfile).toHaveBeenLastCalledWith(
        expect.objectContaining({ pronouns: "she", customPronouns: "" }),
      ),
    );
    expect(wrapper.find(customInput).exists()).toBe(false);

    select.vm.$emit("update:modelValue", "custom");
    await wrapper.vm.$nextTick();
    const input = wrapper.get(customInput);
    expect(input.attributes("maxlength")).toBe("40");
    await input.setValue("  xe/xem  ");
    await vi.waitFor(() =>
      expect(setUserProfile).toHaveBeenLastCalledWith(
        expect.objectContaining({
          pronouns: "custom",
          customPronouns: "xe/xem",
        }),
      ),
    );
    // The field shows the saved wording once the autosave settles.
    await vi.waitFor(() =>
      expect((input.element as HTMLInputElement).value).toBe("xe/xem"),
    );

    const savesBefore = setUserProfile.mock.calls.length;
    select.vm.$emit("update:modelValue", "male");
    await wrapper.vm.$nextTick();
    expect(pronounsSelect(wrapper).props("modelValue")).toBe("custom");
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(setUserProfile).toHaveBeenCalledTimes(savesBefore);
  });

  it("focuses the custom pronouns field when Custom is picked", async () => {
    installPineApi("linux");
    const host = document.createElement("div");
    document.body.append(host);
    const { wrapper } = mountDialog({ attachTo: host });
    try {
      await openSection(wrapper, "自定义");
      pronounsSelect(wrapper).vm.$emit("update:modelValue", "custom");
      await wrapper.vm.$nextTick();
      await wrapper.vm.$nextTick();

      const input = wrapper.get("#pine-user-profile-custom-pronouns");
      expect(document.activeElement).toBe(input.element);
    } finally {
      wrapper.unmount();
      host.remove();
    }
  });

  it("keeps focus on the trigger when saved custom pronouns load", async () => {
    installPineApi("linux");
    getUserProfile.mockResolvedValue({
      ...createDefaultPineUserProfile(),
      customPronouns: "ze/zir",
      pronouns: "custom",
    });
    const host = document.createElement("div");
    document.body.append(host);
    const { wrapper } = mountDialog({ attachTo: host });
    try {
      await openSection(wrapper, "自定义");
      await vi.waitFor(() =>
        expect(
          wrapper.find("#pine-user-profile-custom-pronouns").exists(),
        ).toBe(true),
      );
      await wrapper.vm.$nextTick();
      expect(document.activeElement).not.toBe(
        wrapper.get("#pine-user-profile-custom-pronouns").element,
      );
    } finally {
      wrapper.unmount();
      host.remove();
    }
  });

  it("shows saved custom pronouns", async () => {
    installPineApi("linux");
    getUserProfile.mockResolvedValue({
      ...createDefaultPineUserProfile(),
      customPronouns: "ze/zir",
      pronouns: "custom",
    });
    const { wrapper } = mountDialog();
    await openSection(wrapper, "自定义");

    await vi.waitFor(() =>
      expect(pronounsSelect(wrapper).props("modelValue")).toBe("custom"),
    );
    expect(
      (
        wrapper.get("#pine-user-profile-custom-pronouns")
          .element as HTMLInputElement
      ).value,
    ).toBe("ze/zir");
  });

  it("turns on the Monet font family from Appearance only", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "通用");
    expect(
      wrapper.find('[data-testid="pine-monet-font-toggle"]').exists(),
    ).toBe(false);
    await openSection(wrapper, "外观");
    expect(wrapper.text()).toContain("Monet 字体系列");
    const toggle = wrapper.get('[data-testid="pine-monet-font-toggle"]');

    await toggle.trigger("click");
    await wrapper.vm.$nextTick();

    expect(document.documentElement.classList.contains("reading-font")).toBe(
      true,
    );
    await vi.waitFor(() =>
      expect(setUserProfile).toHaveBeenLastCalledWith(
        expect.objectContaining({ monetMode: true }),
      ),
    );
    await openSection(wrapper, "自定义");
    const styleGroup = wrapper.getComponent<typeof ToggleGroup>(
      '[aria-labelledby="pine-user-profile-style-label"]',
    );
    expect(styleGroup.props("disabled")).toBeFalsy();
  });

  it("applies and persists language and theme selections", async () => {
    const { i18n, pinia, wrapper } = mountDialog();

    wrapper
      .findAllComponents(Select)[0]
      ?.vm.$emit("update:modelValue", "en-US");
    await wrapper.vm.$nextTick();
    await openSection(wrapper, "Appearance");
    selectLabelledBy(wrapper, "pine-appearance-setting").vm.$emit(
      "update:modelValue",
      "dark",
    );
    await wrapper.vm.$nextTick();

    expect(i18n.global.locale.value).toBe("en-US");
    expect(document.documentElement.lang).toBe("en-US");
    expect(window.localStorage.getItem(APP_LOCALE_STORAGE_KEY)).toBe("en-US");
    expect(useAppearanceStore(pinia).themePreference).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_PREFERENCE_STORAGE_KEY)).toBe(
      "dark",
    );
  });

  it("loads the recommended compaction strategy and persists changes", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "智能体");
    await vi.waitFor(() =>
      expect(getContextCompactionStrategy).toHaveBeenCalled(),
    );
    const group = selectLabelledBy(
      wrapper,
      "pine-context-compaction-strategy-setting",
    );

    expect(group.props("modelValue")).toBe("recommended");
    group.vm.$emit("update:modelValue", "passive");

    await vi.waitFor(() =>
      expect(setContextCompactionStrategy).toHaveBeenCalledWith({
        strategy: "passive",
      }),
    );
  });

  it("defaults the compaction route to the model and persists changes", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "智能体");
    await vi.waitFor(() =>
      expect(getContextCompactionRoute).toHaveBeenCalled(),
    );
    const group = selectLabelledBy(
      wrapper,
      "pine-context-compaction-route-setting",
    );

    expect(group.props("modelValue")).toBe("model");
    expect(selectOption(wrapper, "semantic")).toBeDefined();
    group.vm.$emit("update:modelValue", "semantic");

    await vi.waitFor(() =>
      expect(setContextCompactionRoute).toHaveBeenCalledWith({
        route: "semantic",
      }),
    );
  });

  it("loads and saves diagnostic logging in general preferences", async () => {
    installPineApi("linux");
    getDiagnosticLogging.mockResolvedValueOnce(true);
    const { wrapper } = mountDialog();
    await flushPromises();
    const toggle = wrapper.get(
      '[data-testid="pine-diagnostic-logging-toggle"]',
    );
    expect(toggle.attributes("aria-checked")).toBe("true");
    expect(toggle.attributes("disabled")).toBeUndefined();
    await toggle.trigger("click");
    await flushPromises();
    expect(setDiagnosticLogging).toHaveBeenCalledWith({ enabled: false });
    expect(toggle.attributes("aria-checked")).toBe("false");
  });

  it("restores the diagnostic logging toggle when saving fails", async () => {
    installPineApi("linux");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    setDiagnosticLogging.mockRejectedValueOnce(
      new Error("Unable to save settings"),
    );
    const { wrapper } = mountDialog();
    await flushPromises();
    const toggle = wrapper.get(
      '[data-testid="pine-diagnostic-logging-toggle"]',
    );
    await toggle.trigger("click");
    await flushPromises();
    expect(setDiagnosticLogging).toHaveBeenCalledWith({ enabled: true });
    expect(toggle.attributes("aria-checked")).toBe("false");
    expect(toggle.attributes("disabled")).toBeUndefined();
    expect(consoleError).toHaveBeenCalled();
  });

  it("toggles the macOS sidebar vibrancy effect", async () => {
    installPineApi("darwin");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "外观");
    const toggle = wrapper.get('[data-testid="pine-sidebar-vibrancy-toggle"]');

    expect(wrapper.text()).toContain("\u4fa7\u680f\u539f\u751f\u6750\u8d28");

    await toggle.trigger("click");

    expect(
      document.documentElement.classList.contains("sidebar-vibrancy"),
    ).toBe(true);
    expect(window.localStorage.getItem(SIDEBAR_VIBRANCY_STORAGE_KEY)).toBe(
      "true",
    );
    expect(setSidebarVibrancy).toHaveBeenCalledWith({ enabled: true });

    await toggle.trigger("click");

    expect(
      document.documentElement.classList.contains("sidebar-vibrancy"),
    ).toBe(false);
    expect(window.localStorage.getItem(SIDEBAR_VIBRANCY_STORAGE_KEY)).toBe(
      "false",
    );
    expect(setSidebarVibrancy).toHaveBeenCalledWith({ enabled: false });
  });

  it("offers matching the prompt style while reply suggestions are on", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "智能体");
    const style = wrapper.get(
      '[data-testid="pine-reply-suggestion-style-toggle"]',
    );
    const suggestions = wrapper.get(
      '[data-testid="pine-reply-suggestions-toggle"]',
    );

    expect(wrapper.text()).toContain("模仿我的提示词风格");
    expect(style.attributes("aria-checked")).toBe("true");
    await style.trigger("click");
    expect(style.attributes("aria-checked")).toBe("false");

    await suggestions.trigger("click");
    expect(style.attributes("disabled")).toBeDefined();
  });

  it("changes the font size from Appearance", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "外观");
    expect(wrapper.text()).toContain("字体大小");
    const root = document.documentElement;
    const value = () =>
      wrapper.get('[data-testid="pine-font-size-value"]').text();
    const thumb = wrapper.get(
      '[role="slider"][aria-labelledby="pine-font-size-setting"]',
    );
    expect(value()).toBe("100%（默认）");
    expect(thumb.attributes("aria-valuetext")).toBe("100%（默认）");

    // A drag shows its size on the way and applies it at the end.
    const slider = wrapper
      .findAllComponents(Slider)
      .find(
        (item) => item.attributes("data-testid") === "pine-font-size-slider",
      );
    slider?.vm.$emit("update:modelValue", [4]);
    await wrapper.vm.$nextTick();
    expect(value()).toBe("120%");
    expect(root.style.fontSize).toBe("");
    slider?.vm.$emit("valueCommit", [4]);
    expect(root.style.fontSize).toBe("120%");

    await wrapper.vm.$nextTick();
    const ticks = wrapper.findAll('[data-testid="pine-font-size-tick"]');
    expect(ticks.map((tick) => tick.text())).toEqual([
      "85%",
      "90%",
      "100%",
      "110%",
      "120%",
      "130%",
    ]);
    await ticks[2].trigger("click");
    expect(root.style.fontSize).toBe("");
    expect(value()).toBe("100%（默认）");
  });

  it.each(["darwin", "win32"] as const)(
    "turns the startup animation off on %s",
    async (platform) => {
      installPineApi(platform);
      const { wrapper } = mountDialog();
      await openSection(wrapper, "外观");
      const toggle = wrapper.get(
        '[data-testid="pine-startup-animation-toggle"]',
      );
      expect(toggle.attributes("aria-checked")).toBe("true");
      await toggle.trigger("click");
      expect(toggle.attributes("aria-checked")).toBe("false");
      expect(window.localStorage.getItem(STARTUP_ANIMATION_STORAGE_KEY)).toBe(
        "false",
      );
    },
  );

  it("offers no startup animation switch where none plays", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "外观");
    expect(
      wrapper.find('[data-testid="pine-startup-animation-toggle"]').exists(),
    ).toBe(false);
  });

  it("turns the working glow off and on", async () => {
    installPineApi("linux");
    const { wrapper } = mountDialog();
    await openSection(wrapper, "外观");
    const toggle = wrapper.get('[data-testid="pine-composer-glow-toggle"]');

    expect(wrapper.text()).toContain("工作光效");
    expect(toggle.attributes("aria-checked")).toBe("true");

    await toggle.trigger("click");
    expect(toggle.attributes("aria-checked")).toBe("false");
    expect(window.localStorage.getItem(COMPOSER_GLOW_STORAGE_KEY)).toBe(
      "false",
    );

    await toggle.trigger("click");
    expect(window.localStorage.getItem(COMPOSER_GLOW_STORAGE_KEY)).toBe("true");
  });
});

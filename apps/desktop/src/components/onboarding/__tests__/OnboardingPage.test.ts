import { DOMWrapper, flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAppI18n } from "@/app/i18n";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "@/shared/projects";
import { createDefaultPineUserProfile } from "@/shared/userProfile";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useModelsStore } from "@/stores/models";
import { useOctavoSetupStore } from "@/stores/octavoSetup";
import { useOctavoKeyNoticeStore } from "@/stores/octavoKeyNotice";
import { useOnboardingStore } from "@/stores/onboarding";
import { useProjectStore } from "@/stores/project";
import { useUpdaterStore } from "@/stores/updater";
import OctavoSetupDialog from "@/components/octavo/OctavoSetupDialog.vue";
import ConnectModelDialog from "../ConnectModelDialog.vue";
import OnboardingPage from "../OnboardingPage.vue";

type Catalog = ReturnType<typeof useModelsStore>["catalog"];
/** Its timing has tests of its own. */
const exit = vi.hoisted(() => ({
  play: vi.fn<() => Promise<void> | undefined>(),
}));
vi.mock("../onboardingExit", () => ({ playOnboardingExit: exit.play }));

const provider = (id: string, name: string, configured: boolean) => ({
  id,
  name,
  configured,
  authMethods: [],
});
const model = (providerId: string, id: string) => ({
  id,
  name: id,
  providerId,
  supportedThinkingLevels: ["medium"],
});
const catalog = (value: object) => value as unknown as Catalog;
const NOTHING = catalog({
  providers: [provider("openai", "OpenAI", false)],
  models: [model("openai", "gpt")],
});
const OWN = catalog({
  providers: [provider("openai", "OpenAI", true)],
  models: [model("openai", "gpt")],
  selection: { providerId: "openai", modelId: "gpt", thinkingLevel: "medium" },
});
const OCTAVO = catalog({
  providers: [
    provider("openai", "OpenAI", false),
    provider("octavo-account", "Octavo", true),
  ],
  models: [model("octavo-account", "octavo-chat")],
});

/** Someone with a model of their own who also signs in. */
const BOTH = catalog({
  providers: [
    provider("openai", "OpenAI", true),
    provider("octavo-account", "Octavo", true),
  ],
  models: [
    model("openai", "gpt"),
    model("octavo-account", "octavo-chat"),
    { ...model("octavo-account", "octavo-light"), recommendedFor: ["title"] },
  ],
  selection: { providerId: "openai", modelId: "gpt", thinkingLevel: "medium" },
});
const OWN_TITLE = { providerId: "openai", modelId: "gpt" };

const folder = {
  id: "folder-1",
  access: "read-write" as const,
  name: "Reports",
  path: "/work/Reports",
};
const project = (id: string, path = "/tmp/x") =>
  ({
    id,
    name: id,
    defaultFolderId: "f",
    folders: [{ ...folder, id: "f", path, isAvailable: true }],
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    schemaVersion: 1,
  }) as PineProject;

const setUserProfile = vi.fn();
const createProject = vi.fn();
const openProject = vi.fn();
const pickProjectFolders = vi.fn();
const selectUtilityModel = vi.fn();
const selectModel = vi.fn();
const getModelPicks = vi.fn();
const restoreModelPicks = vi.fn();
const mounted: { unmount: () => void }[] = [];

const byId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
async function click(id: string): Promise<void> {
  const element = byId(id);
  if (!element) throw new Error(`No ${id}`);
  await new DOMWrapper(element).trigger("click");
  await flushPromises();
}
/** Picks the last of a step's options. */
async function choose(field: string): Promise<void> {
  await new DOMWrapper(
    document.querySelector(
      `[data-testid="onboarding-${field}"] button:last-child`,
    ),
  ).trigger("click");
}
async function type(id: string, value: string): Promise<void> {
  await new DOMWrapper(
    document.querySelector<HTMLInputElement>(`#onboarding-${id}`),
  ).setValue(value);
}
const step = () => byId("onboarding")?.dataset.step;
const isDone = (name: string) =>
  document.querySelector<HTMLElement>(`li[data-step="${name}"]`)?.dataset.done;

async function mountPage(
  first: Catalog = NOTHING,
  accountState: "signed-out" | "signed-in" | "unavailable" = "signed-out",
) {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      aldineAccount: {
        status: () => Promise.resolve({ state: accountState, name: "Kim" }),
        onChanged: () => () => undefined,
        signIn: vi.fn().mockResolvedValue({ ok: false, problem: "cancelled" }),
      },
      getModelCatalog: () => Promise.resolve(useModelsStore().catalog),
      discoverOctavoModels: () => Promise.resolve({ connected: false }),
      getUserProfile: () =>
        Promise.resolve({ ...createDefaultPineUserProfile(), nickname: "Kim" }),
      setUserProfile,
      createProject,
      openProject,
      pickProjectFolders,
      selectUtilityModel,
      selectModel,
      getModelPicks,
      restoreModelPicks,
      getAutoApprovalSettings: () =>
        Promise.resolve({ strategy: "model", decisionsModel: "jev" }),
    },
  });
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }],
  });
  await router.push("/");
  useProjectStore().projects = [project(TEMPORARY_WORKSPACE_PROJECT_ID)];
  await useAldineAccountStore().connect();
  useModelsStore().catalog = first;
  const wrapper = mount(
    {
      render: () => [
        h(OnboardingPage),
        h(ConnectModelDialog),
        h(OctavoSetupDialog),
      ],
    },
    {
      attachTo: document.body,
      global: {
        plugins: [pinia, router, createAppI18n("en-US")],
        stubs: { ProjectSessionBackground: true, PineCharacter: true },
      },
    },
  );
  mounted.push(wrapper);
  await flushPromises();
  return { store: useOnboardingStore(), tabs: useContentTabsStore() };
}

beforeEach(() => {
  localStorage.clear();
  selectUtilityModel.mockReset().mockResolvedValue({ updated: true });
  selectModel.mockReset().mockResolvedValue({ disposed: false });
  getModelPicks.mockReset().mockResolvedValue({ utilityModel: OWN_TITLE });
  restoreModelPicks.mockReset().mockResolvedValue({ updated: true });
  setUserProfile.mockReset().mockResolvedValue({ updated: true });
  createProject
    .mockReset()
    .mockResolvedValue({ project: project("p-new", folder.path) });
  openProject
    .mockReset()
    .mockImplementation(({ id }: { id: string }) =>
      Promise.resolve({ project: project(id) }),
    );
  pickProjectFolders.mockReset().mockResolvedValue({ folders: [folder] });
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = "";
  Reflect.deleteProperty(window, "pine");
});

describe("OnboardingPage", () => {
  it("can be skipped step by step, changing nothing", async () => {
    const { store } = await mountPage();
    expect(step()).toBe("model");
    expect(byId("onboarding-continue")).toBeNull();
    await click("onboarding-skip");
    expect(step()).toBe("you");
    expect(isDone("model")).toBe("false");
    await choose("work-style");
    await type("nickname", "Someone");
    await click("onboarding-skip");
    expect(step()).toBe("work");
    expect(isDone("you")).toBe("false");
    await click("onboarding-skip");
    expect(step()).toBe("start");
    expect(isDone("work")).toBe("false");
    await click("onboarding-skip");
    expect(store.isOpen).toBe(false);
    expect(store.needsModel).toBe(true);
    expect(setUserProfile).not.toHaveBeenCalled();
  });

  it("offers both ways alike, and marks one done once it has a model", async () => {
    await mountPage();
    expect(byId("onboarding-account-sign-in")?.dataset.variant).toBe(
      byId("onboarding-own-connect")?.dataset.variant,
    );
    expect(isDone("model")).toBe("false");
    useModelsStore().catalog = OWN;
    await flushPromises();
    expect(byId("onboarding-own-connected")).not.toBeNull();
    expect(byId("onboarding-account-connected")).toBeNull();
    expect(byId("onboarding-current-model")?.textContent).toContain("gpt");
    expect(isDone("model")).toBe("true");
    await click("onboarding-continue");
    expect(step()).toBe("you");
  });

  it("is not done by a sign-in alone, only once Octavo's models are there", async () => {
    const { store } = await mountPage(NOTHING, "signed-in");
    store.open();
    await flushPromises();
    expect(byId("onboarding-account-connected")).toBeNull();
    expect(byId("onboarding-account-retry")).not.toBeNull();
    expect(isDone("model")).toBe("false");
    useModelsStore().catalog = OCTAVO;
    await flushPromises();
    expect(byId("onboarding-account-connected")).not.toBeNull();
    expect(byId("onboarding-account")?.textContent).toContain("Kim");
    expect(isDone("model")).toBe("true");
  });

  it("leaves the account out where there are none", async () => {
    await mountPage(NOTHING, "unavailable");
    expect(byId("onboarding-account")).toBeNull();
    expect(byId("onboarding-own")).not.toBeNull();
  });

  it("saves how Pine works and starts without a folder in the composer", async () => {
    const { store, tabs } = await mountPage();
    await click("onboarding-skip");
    await choose("work-style");
    await click("onboarding-continue");
    expect(setUserProfile).toHaveBeenCalledWith(
      expect.objectContaining({ nickname: "Kim", workStyle: "collaborate" }),
    );
    expect(isDone("you")).toBe("true");
    const review = document.querySelector(
      '[data-testid="onboarding-approval"] [value="let-me-review"]',
    );
    await new DOMWrapper(review).trigger("click");
    expect(
      document.querySelector(
        '[data-testid="onboarding-approval"] [value="YOLO"]',
      ),
    ).toBeNull();
    await click("onboarding-continue");
    expect(isDone("work")).toBe("true");
    await click("onboarding-chat");
    expect(store.isOpen).toBe(false);
    const draft = tabs.tabs.at(-1)!;
    expect(draft.projectId).toBe(TEMPORARY_WORKSPACE_PROJECT_ID);
    expect(tabs.draftApprovalModeFor(draft.id)).toBe("let-me-review");
    expect(tabs.composerFocusTabId).toBe(draft.id);
  });

  it("makes the chosen folder a project, and reuses the one it already is", async () => {
    const { store, tabs } = await mountPage();
    store.step = "start";
    await flushPromises();
    await click("onboarding-folder");
    expect(createProject).toHaveBeenCalledWith({
      name: "Reports",
      defaultFolderId: "folder-1",
      folders: [folder],
    });
    expect(tabs.tabs.at(-1)?.projectId).toBe("p-new");
    expect(store.isOpen).toBe(false);

    useProjectStore().projects = [project("p-old", folder.path)];
    store.open();
    store.step = "start";
    await flushPromises();
    await click("onboarding-folder");
    expect(createProject).toHaveBeenCalledTimes(1);
    expect(tabs.tabs.at(-1)?.projectId).toBe("p-old");
  });

  it("stays when the folder dialog is cancelled or the project fails", async () => {
    const { store } = await mountPage();
    store.step = "start";
    await flushPromises();
    pickProjectFolders.mockResolvedValueOnce({ folders: [] });
    await click("onboarding-folder");
    expect(createProject).not.toHaveBeenCalled();
    createProject.mockRejectedValueOnce(new Error("no"));
    await click("onboarding-folder");
    expect(store.isOpen).toBe(true);
    expect(byId("onboarding-folder")?.hasAttribute("disabled")).toBe(false);
  });

  it("connects a model in a dialog over the conversation when asked for that alone", async () => {
    const { store } = await mountPage();
    expect(store.isCovering).toBe(true);
    store.connectModel();
    await flushPromises();
    expect(byId("onboarding")).toBeNull();
    expect(store.isCovering).toBe(false);
    expect(byId("connect-model-close")?.textContent).toContain("Cancel");
    useModelsStore().catalog = OWN;
    await flushPromises();
    expect(byId("connect-model-close")?.textContent).toContain("Done");
    await click("connect-model-close");
    expect(store.isOpen).toBe(false);
  });

  it("covers the window until it is closed, starting each step at its heading", async () => {
    const { store } = await mountPage();
    expect(byId("connect-model")).toBeNull();
    expect(document.activeElement?.textContent).toContain("Connect a model");
    await click("onboarding-skip");
    expect(document.activeElement?.tagName).toBe("H1");
    expect(byId("onboarding-close")).toBeNull();
    while (byId("onboarding")) await click("onboarding-skip");
    expect(store.isCovering).toBe(false);
  });

  it("disables its buttons once finished, while the page leaves", async () => {
    const { store } = await mountPage(OWN);
    await click("onboarding-continue");
    exit.play.mockReturnValueOnce(new Promise(() => undefined));
    await click("onboarding-continue");
    expect(store.isOpen).toBe(false);
    const buttons = document.querySelectorAll<HTMLButtonElement>(
      "[data-testid=onboarding] footer button",
    );
    expect(buttons.length).toBeGreaterThan(1);
    expect([...buttons].every((button) => button.disabled)).toBe(true);
  });

  it("keeps the window's shortcuts from acting below it", async () => {
    const { store } = await mountPage();
    const shortcut = vi.fn();
    window.addEventListener("keydown", shortcut);
    const press = () =>
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "k",
          metaKey: true,
          bubbles: true,
        }),
      );
    press();
    expect(shortcut).not.toHaveBeenCalled();
    store.close();
    await flushPromises();
    press();
    expect(shortcut).toHaveBeenCalledTimes(1);
    window.removeEventListener("keydown", shortcut);
  });

  it("has someone connected confirm, writing nothing that stays the same", async () => {
    const { store, tabs } = await mountPage(OWN);
    const before = tabs.tabs.length;
    expect(byId("onboarding")?.textContent).toContain("Check your models");
    expect(byId("onboarding-own-connected")).not.toBeNull();
    expect(document.querySelectorAll("aside li[data-step]")).toHaveLength(2);
    await click("onboarding-continue");
    expect(byId("onboarding")?.textContent).toContain("Check how Pine talks");
    expect(byId("onboarding-approval")).toBeNull();
    expect(
      document.querySelector<HTMLInputElement>("#onboarding-nickname")?.value,
    ).toBe("Kim");
    expect(byId("onboarding-continue")?.textContent).toContain("Done");
    await click("onboarding-continue");
    expect(store.isOpen).toBe(false);
    expect(setUserProfile).not.toHaveBeenCalled();
    expect(tabs.tabs).toHaveLength(before);
  });

  it("saves what someone changes while confirming", async () => {
    const { store } = await mountPage(OWN);
    await click("onboarding-continue");
    await type("nickname", " Robin ");
    await choose("communication-style");
    await click("onboarding-continue");
    expect(setUserProfile).toHaveBeenCalledTimes(1);
    expect(setUserProfile).toHaveBeenCalledWith({
      ...createDefaultPineUserProfile(),
      nickname: "Robin",
      communicationStyle: "warm-friendly",
    });
    expect(store.isOpen).toBe(false);
  });

  /** As after a sign-in, whose models have just arrived. */
  async function signedIn(models: Catalog): Promise<void> {
    useModelsStore().catalog = models;
    await useOctavoSetupStore().offer();
    await flushPromises();
  }
  const steps = () =>
    [...document.querySelectorAll<HTMLElement>("aside li[data-step]")].map(
      (item) => item.dataset.step,
    );

  it("applies Octavo's setup after signing in and tells so on a step", async () => {
    await mountPage();
    expect(steps()).toEqual(["model", "you", "work", "start"]);
    await signedIn(BOTH);
    expect(byId("octavo-setup")).toBeNull();
    expect(step()).toBe("octavo");
    expect(steps()).toEqual(["model", "octavo", "you", "work", "start"]);
    expect(isDone("octavo")).toBe("true");
    expect(byId("onboarding")?.textContent).toContain(
      "Octavo's optimized setup is on",
    );
    expect(
      document.querySelectorAll('[data-testid="octavo-setup-row"]'),
    ).toHaveLength(2);
    expect(selectUtilityModel).toHaveBeenCalledWith({
      providerId: "octavo-account",
      modelId: "octavo-light",
    });
    expect(useModelsStore().selection?.modelId).toBe("octavo-chat");
    await click("onboarding-continue");
    expect(step()).toBe("you");
    expect(restoreModelPicks).not.toHaveBeenCalled();
  });

  it("brings the person's own choices back when they prefer them", async () => {
    await mountPage(OWN);
    await signedIn(BOTH);
    expect(steps()).toEqual(["model", "octavo", "you"]);
    await click("onboarding-own-models");
    expect(restoreModelPicks).toHaveBeenCalledWith({ utilityModel: OWN_TITLE });
    expect(selectModel).toHaveBeenLastCalledWith(
      expect.objectContaining({ ...OWN_TITLE, thinkingLevel: "medium" }),
    );
    expect(step()).toBe("you");
    expect(steps()).toEqual(["model", "you"]);
  });

  it("offers to try again when not all of the setup was applied", async () => {
    await mountPage();
    selectUtilityModel.mockRejectedValueOnce(new Error("no"));
    await signedIn(BOTH);
    expect(isDone("octavo")).toBe("false");
    expect(byId("onboarding-continue")).toBeNull();
    await click("onboarding-octavo-retry");
    expect(isDone("octavo")).toBe("true");
    expect(getModelPicks).toHaveBeenCalledTimes(1);
  });

  it("leads on when the setup can be neither applied nor undone", async () => {
    await mountPage();
    selectUtilityModel.mockRejectedValue(new Error("no"));
    restoreModelPicks.mockRejectedValue(new Error("no"));
    await signedIn(BOTH);
    await click("onboarding-own-models");
    expect(step()).toBe("octavo");
    await click("onboarding-skip");
    expect(step()).toBe("you");
  });

  it("still asks where the setup is not open", async () => {
    const { store } = await mountPage();
    store.close();
    await flushPromises();
    await signedIn(BOTH);
    expect(byId("octavo-setup")).not.toBeNull();
    expect(selectModel).not.toHaveBeenCalled();
  });

  it("waits behind the notice about an old Octavo key", async () => {
    const { store } = await mountPage(
      catalog({ ...NOTHING, hasRetiredOctavoKey: true }),
    );
    expect(store.isOpen).toBe(true);
    expect(byId("onboarding")).toBeNull();
    useOctavoKeyNoticeStore().dismiss();
    await flushPromises();
    expect(step()).toBe("model");
  });

  it("waits behind the notes of an update", async () => {
    const { store } = await mountPage();
    const updater = useUpdaterStore();
    updater.state = {
      ...updater.state,
      updatedNotes: { version: "9.9.9" },
    } as unknown as typeof updater.state;
    await flushPromises();
    expect(store.isOpen).toBe(true);
    expect(byId("onboarding")).toBeNull();
    expect(store.isCovering).toBe(false);
  });
});

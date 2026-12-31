import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { computed } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineProject } from "@/shared/projects";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useOnboardingStore } from "@/stores/onboarding";
import { useProjectIndexStore } from "@/stores/projectIndex";
import ProjectIndexDialog from "../ProjectIndexDialog.vue";

const activate = vi.fn();
const openForDraft = vi.fn();

vi.mock("@/composables/useContentTabNavigation", () => ({
  useContentTabNavigation: () => ({
    activeTab: computed(() => useContentTabsStore().tabs[0] ?? null),
    activate,
  }),
}));
vi.mock("@/composables/useDraftProjectOpener", () => ({
  useDraftProjectOpener: () => openForDraft,
}));

const project: PineProject = {
  schemaVersion: 1,
  createdAt: "",
  defaultFolderId: "f1",
  folders: [],
  id: "new-project",
  name: "Notes",
  updatedAt: "",
};

const mounted: VueWrapper[] = [];

function mountDialog() {
  const wrapper = mount(ProjectIndexDialog, {
    attachTo: document.body,
    global: { plugins: [createAppI18n("zh-CN")] },
  });
  mounted.push(wrapper);
  return wrapper;
}

const dialog = () =>
  document.querySelector('[data-testid="project-index-dialog"]');

async function press(testId: string): Promise<void> {
  document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click();
  await flushPromises();
}

beforeEach(() => {
  setActivePinia(createPinia());
  activate.mockReset();
  openForDraft.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = "";
});

describe("ProjectIndexDialog", () => {
  it("opens a session in the project with the prompt, not yet sent", async () => {
    const tabs = useContentTabsStore();
    const store = useProjectIndexStore();
    const wrapper = mountDialog();
    store.offer(project);
    await flushPromises();
    expect(dialog()?.textContent).toContain("为“Notes”建立索引？");

    await press("project-index-start");

    expect(openForDraft).toHaveBeenCalledWith("new-project");
    // The untouched new session on screen is taken for it.
    expect(tabs.tabs).toHaveLength(1);
    expect(tabs.tabs[0]).toMatchObject({ projectId: "new-project" });
    expect(activate).toHaveBeenCalledWith(tabs.tabs[0].id);
    expect(store.pendingPrompt?.tabId).toBe(tabs.tabs[0].id);
    expect(store.pendingPrompt?.text).toContain("项目记忆");
    expect(
      store.pendingPrompt?.text.endsWith("额外指令：[[选填，不填则忽略]]"),
    ).toBe(true);
    expect(wrapper.emitted("start")).toHaveLength(1);
    expect(dialog()).toBeNull();
  });

  it("opens another tab when the draft on screen has been started", async () => {
    const tabs = useContentTabsStore();
    tabs.noteComposerText(tabs.tabs[0].id, true);
    const before = tabs.tabs[0].projectId;
    mountDialog();
    useProjectIndexStore().offer(project);
    await flushPromises();

    await press("project-index-start");

    expect(tabs.tabs).toHaveLength(2);
    expect(tabs.tabs[0].projectId).toBe(before);
    expect(tabs.tabs[1]).toMatchObject({ projectId: "new-project" });
  });

  it("does nothing when declined", async () => {
    const tabs = useContentTabsStore();
    const store = useProjectIndexStore();
    const wrapper = mountDialog();
    store.offer(project);
    await flushPromises();

    await press("project-index-later");

    expect(store.offeredProject).toBeNull();
    expect(store.pendingPrompt).toBeNull();
    expect(openForDraft).not.toHaveBeenCalled();
    expect(tabs.tabs).toHaveLength(1);
    expect(wrapper.emitted("start")).toBeUndefined();
  });

  it("waits for the first-run setup to leave", async () => {
    const onboarding = useOnboardingStore();
    onboarding.open();
    mountDialog();
    useProjectIndexStore().offer(project);
    await flushPromises();
    expect(dialog()).toBeNull();

    onboarding.close();
    await flushPromises();
    expect(dialog()).not.toBeNull();
  });
});

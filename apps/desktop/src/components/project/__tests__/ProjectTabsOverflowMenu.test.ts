import { DOMWrapper, flushPromises, mount } from "@vue/test-utils";
import { createTestingPinia } from "@pinia/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import { useConversationSearchStore } from "@/stores/conversationSearch";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";
import ProjectTabsOverflowMenu from "../ProjectTabsOverflowMenu.vue";

const activeTab = vi.hoisted(() => {
  const ref: { value: object | null } = { value: null };
  return ref;
});
vi.mock("@/composables/useContentTabNavigation", () => ({
  useContentTabNavigation: () => ({
    activeTab,
    close: vi.fn(),
    removeSession: vi.fn(),
  }),
}));
const forkSession = vi.hoisted(() => vi.fn());
vi.mock("@/composables/useSessionFork", () => ({
  useSessionFork: () => ({ forkSession }),
}));
const setSessionPinned = vi.hoisted(() => vi.fn());
vi.mock("@/composables/useSessionPin", () => ({
  useSessionPin: () => ({ setSessionPinned }),
}));
vi.mock("@/composables/useSessionExport", () => ({
  useSessionExport: () => ({ exportSession: vi.fn() }),
}));
vi.mock("@/composables/useProjectFileChanges", () => ({
  useProjectFileChanges: () => ({ emitProjectFilesChanged: vi.fn() }),
}));

function mountMenu(
  projectId: string,
  orchestrator = false,
  project: object = {},
) {
  activeTab.value = {
    id: "t",
    kind: "session",
    state: "bound",
    projectId,
    sessionId: "s1",
    ...(orchestrator ? { orchestrator: true } : {}),
  };
  const pinia = createTestingPinia({ createSpy: vi.fn });
  const sessions = useSessionStore(pinia);
  vi.mocked(useProjectStore(pinia).projectById).mockReturnValue(
    project as never,
  );
  sessions.allRecentSessions = [{ id: "parent" }] as never;
  vi.mocked(sessions.recentSessionsFor).mockReturnValue([
    {
      id: "s1",
      createdAt: "2026-11-26T00:00:00.000Z",
      messageCount: 1,
      updatedAt: "2026-11-26T00:00:00.000Z",
    },
  ]);
  return mount(ProjectTabsOverflowMenu, {
    attachTo: document.body,
    global: { plugins: [createAppI18n("en-US"), pinia] },
  });
}

/** An item's words, without its shortcut. */
function labelOf(item: Element): string | undefined {
  const words = item.cloneNode(true) as Element;
  words.querySelector('[aria-hidden="true"][data-visible]')?.remove();
  return words.textContent?.trim();
}

async function openMenu(wrapper: ReturnType<typeof mountMenu>) {
  const trigger = wrapper.get('button[aria-label="More actions"]');
  await trigger.trigger("pointerdown", { button: 0, ctrlKey: false });
  await trigger.trigger("keydown", { key: "Enter" });
  await flushPromises();
  return [...document.querySelectorAll('[role="menuitem"]')].map(labelOf);
}

afterEach(() => {
  document.body.innerHTML = "";
});

async function choose(label: string) {
  const item = [...document.querySelectorAll('[role="menuitem"]')].find(
    (entry) => labelOf(entry) === label,
  );
  await new DOMWrapper(item).trigger("click");
  await flushPromises();
}

describe("ProjectTabsOverflowMenu", () => {
  it("offers Pin and Fork beside the other session actions", async () => {
    const wrapper = mountMenu("p1");
    expect(await openMenu(wrapper)).toEqual([
      "Search conversation",
      "Pin conversation",
      "Rename conversation",
      "Fork conversation",
      "Export conversation",
      "Delete conversation",
    ]);
    await choose("Pin conversation");
    expect(setSessionPinned).toHaveBeenCalledWith("p1", "s1", true);
    await openMenu(wrapper);
    await choose("Fork conversation");
    expect(forkSession).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1" }),
    );
    wrapper.unmount();
  });

  it("opens the conversation's search once the menu is gone", async () => {
    const wrapper = mountMenu("p1");
    const search = useConversationSearchStore();
    await openMenu(wrapper);
    await choose("Search conversation");
    await vi.waitFor(() => expect(search.request).toHaveBeenCalledWith("s1"));
    expect(document.activeElement).not.toBe(
      wrapper.get('button[aria-label="More actions"]').element,
    );
    wrapper.unmount();
  });

  it("unpins a pinned session", async () => {
    const wrapper = mountMenu("p1", false, {
      pinnedSessions: { s1: "2026-12-30T00:00:00.000Z" },
    });
    await openMenu(wrapper);
    await choose("Unpin conversation");
    expect(setSessionPinned).toHaveBeenCalledWith("p1", "s1", false);
    wrapper.unmount();
  });

  it("offers no Pin for a sub-session, which follows its parent", async () => {
    const wrapper = mountMenu("p1", false, {
      sessionParents: { s1: "parent" },
    });
    expect(await openMenu(wrapper)).toEqual([
      "Search conversation",
      "Rename conversation",
      "Fork conversation",
      "Export conversation",
      "Delete conversation",
    ]);
    wrapper.unmount();
  });

  it("offers Clear conversation, confirmed with Clear, in the Assistant's tab", async () => {
    const wrapper = mountMenu(TEMPORARY_WORKSPACE_PROJECT_ID, true);
    expect(await openMenu(wrapper)).toEqual([
      "Search conversation",
      "Export conversation",
      "Clear conversation",
    ]);
    const item = [...document.querySelectorAll('[role="menuitem"]')].find(
      (entry) => entry.textContent?.trim() === "Clear conversation",
    );
    await new DOMWrapper(item).trigger("click");
    await flushPromises();
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain(
      "Clear the Orchestrator's conversation?",
    );
    expect(dialog?.textContent).toContain("Its notes in Memory are kept.");
    const buttons = [...(dialog?.querySelectorAll("button") ?? [])].map(
      (button) => button.textContent?.trim(),
    );
    expect(buttons).toEqual(["Cancel", "Clear"]);
    wrapper.unmount();
  });
});

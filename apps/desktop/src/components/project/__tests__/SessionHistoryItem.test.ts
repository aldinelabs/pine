import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { ProjectSessionSearchResult } from "@/shared/sessions";
import type { SessionMovesChange } from "@/shared/sessionMoves";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import { useSessionStore } from "@/stores/session";
import { useSessionUnreadStore } from "@/stores/sessionUnread";
import SessionHistoryItem from "../SessionHistoryItem.vue";

const session = {
  id: "session-1",
  projectId: "p1",
} as unknown as ProjectSessionSearchResult;

function mountItem(
  item: ProjectSessionSearchResult = session,
  extra: Record<string, unknown> = {},
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(SessionHistoryItem, {
    props: {
      groups: [],
      isActive: false,
      session: item,
      title: "Fix bug",
      ...extra,
    },
    global: {
      plugins: [pinia, createAppI18n("en-US")],
      stubs: { SessionContextMenu: { template: "<div><slot /></div>" } },
    },
  });
  return wrapper;
}

describe("SessionHistoryItem", () => {
  it("shows the device a conversation is on, and what it does there", async () => {
    const wrapper = mountItem();
    expect(wrapper.find('[data-slot="session-device"]').exists()).toBe(false);
    let announce!: (change: SessionMovesChange) => void;
    const moves = {
      phase: "away",
      device: { id: "b", name: "Studio" },
      activity: "running",
    } as const;
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        sessionMoves: {
          list: () =>
            Promise.resolve({
              moves: { "session-1": moves },
              syncsConversations: true,
            }),
          onChanged: (listener: typeof announce) => (announce = listener),
        },
      },
    });
    await useSessionMovesStore().load("p1");
    const title = () => wrapper.get('[data-slot="session-title"]');
    expect(
      wrapper.get('[data-slot="session-device"]').attributes("aria-label"),
    ).toBe("On Studio");
    expect(title().classes()).toContain("shimmer");
    announce({
      projectId: "p1",
      moves: { "session-1": { phase: "away", device: moves.device } },
      syncsConversations: true,
    });
    await wrapper.vm.$nextTick();
    expect(title().classes()).not.toContain("shimmer");
    // Its device knows more than the cloud, while it can be reached.
    useDeviceConversationsStore().devices = [
      {
        deviceId: "b",
        connection: { state: "connected" },
        conversations: [{ sessionId: "session-1", status: "approval" }],
      } as never,
    ];
    await wrapper.vm.$nextTick();
    expect(
      wrapper.get('[data-slot="session-status"]').attributes("data-status"),
    ).toBe("approval");
    // One that was only moved there looks like any other here.
    announce({
      projectId: "p1",
      moves: { "session-1": moves },
      syncsConversations: false,
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-slot="session-device"]').exists()).toBe(false);
    expect(title().classes()).not.toContain("shimmer");
  });

  it("shimmers the title while the session is running", async () => {
    const wrapper = mountItem();
    const title = () => wrapper.get('[data-slot="session-title"]');
    expect(title().classes()).not.toContain("shimmer");

    useSessionStore().stateFor(session.id).isRunning = true;
    await wrapper.vm.$nextTick();
    expect(title().classes()).toContain("shimmer");
    expect(title().attributes("data-running")).toBe("true");

    useSessionStore().stateFor(session.id).isRunning = false;
    await wrapper.vm.$nextTick();
    expect(title().classes()).not.toContain("shimmer");
  });

  it("shows running and unread in the indent column", async () => {
    const wrapper = mountItem(session, { depth: 1 });
    const status = () => wrapper.get('[data-slot="session-status"]');
    const label = () =>
      wrapper.get('[data-slot="sidebar-menu-sub-button"]').find(".sr-only");
    expect(status().attributes("data-status")).toBe("idle");
    expect(status().attributes("aria-hidden")).toBe("true");
    expect(label().exists()).toBe(false);
    // Outside the clipping button, so it can sit under the project icon.
    expect(
      wrapper
        .find(
          '[data-slot="sidebar-menu-sub-button"] [data-slot="session-status"]',
        )
        .exists(),
    ).toBe(false);

    const state = useSessionStore().stateFor(session.id);
    state.isRunning = true;
    await wrapper.vm.$nextTick();
    expect(status().attributes("data-status")).toBe("running");
    expect(label().text()).toBe("Running");

    // Running wins over an unread mark, then the mark shows once it ends.
    useSessionUnreadStore().markUnread(session.id);
    await wrapper.vm.$nextTick();
    expect(status().attributes("data-status")).toBe("running");
    state.isRunning = false;
    await wrapper.vm.$nextTick();
    expect(status().attributes("data-status")).toBe("unread");
    expect(label().text()).toBe("Unread");

    useSessionUnreadStore().markRead(session.id);
    await wrapper.vm.$nextTick();
    expect(status().attributes("data-status")).toBe("idle");
    expect(label().exists()).toBe(false);
  });

  it("shows when an automation run started", () => {
    const wrapper = mountItem({
      ...session,
      automationRun: {
        automationId: "a1",
        runId: "r1",
        name: "Daily summary",
        startedAt: "2026-11-03T09:05:00.000Z",
      },
    });
    expect(wrapper.find('[data-slot="session-automation-icon"]').exists()).toBe(
      true,
    );
    expect(wrapper.get('[data-slot="session-automation-time"]').text()).toMatch(
      /11\/3/,
    );
    expect(
      mountItem().find('[data-slot="session-automation-time"]').exists(),
    ).toBe(false);
  });

  it("marks sessions WeChat started or used", () => {
    const marker = (item: ProjectSessionSearchResult) =>
      mountItem(item).find('[data-slot="session-wechat-origin"]');
    const started = marker({ ...session, origin: "wechat" });
    expect(started.attributes("aria-label")).toBe("From WeChat");
    expect(started.attributes("title")).toBe("From WeChat");
    expect(
      marker({ ...session, origin: "wechat-used" }).attributes("title"),
    ).toBe("Used from WeChat");
    expect(marker(session).exists()).toBe(false);
    // An automation run keeps its own icon.
    const run = mountItem({
      ...session,
      origin: "wechat",
      automationRun: {
        automationId: "a1",
        runId: "r1",
        name: "Daily summary",
        startedAt: "2026-11-03T09:05:00.000Z",
      },
    });
    expect(run.find('[data-slot="session-wechat-origin"]').exists()).toBe(
      false,
    );
    expect(run.find('[data-slot="session-automation-icon"]').exists()).toBe(
      true,
    );
  });

  it("marks sessions the Assistant dispatched", () => {
    const marker = (item: typeof session) =>
      mountItem(item).find('[data-slot="session-assistant-origin"]');
    expect(marker(session).exists()).toBe(false);
    const marked = marker({ ...session, fromAssistant: true });
    expect(marked.attributes("title")).toBe("From Orchestrator");
    expect(marked.find('[data-icon="orchestrator"]').exists()).toBe(true);
  });

  it("puts what waits on the user first in the indent column", async () => {
    const wrapper = mountItem();
    const status = () =>
      wrapper.get('[data-slot="session-status"]').attributes("data-status");
    const label = () =>
      wrapper.get('[data-slot="session-status-label"]').text();
    // The old end-of-row shield is gone.
    expect(
      wrapper.find('[data-slot="session-awaiting-approval"]').exists(),
    ).toBe(false);

    const state = useSessionStore().stateFor(session.id);
    useSessionUnreadStore().markUnread(session.id);
    state.isRunning = true;
    state.pendingQuestionnaires = [
      { requestId: "q1" } as (typeof state.pendingQuestionnaires)[number],
    ];
    await wrapper.vm.$nextTick();
    expect(status()).toBe("answer");
    expect(label()).toBe("Waiting for your answer");

    state.pendingApprovals = [
      { requestId: "r1" } as (typeof state.pendingApprovals)[number],
    ];
    await wrapper.vm.$nextTick();
    expect(status()).toBe("approval");
    expect(label()).toBe("Waiting for your approval");
    expect(
      wrapper.find('[data-slot="session-awaiting-approval"]').exists(),
    ).toBe(false);

    state.pendingApprovals = [];
    state.pendingQuestionnaires = [];
    await wrapper.vm.$nextTick();
    expect(status()).toBe("running");

    state.isRunning = false;
    await wrapper.vm.$nextTick();
    expect(status()).toBe("unread");
    useSessionUnreadStore().markRead(session.id);
  });

  it("toggles sub-sessions from the chevron and the arrow keys", async () => {
    const wrapper = mountItem(session, { subSessionCount: 2 });
    const row = wrapper.get('[data-slot="sidebar-menu-sub-button"]');
    const chevron = wrapper.get('[data-slot="session-sub-sessions-toggle"]');

    expect(row.attributes("aria-expanded")).toBe("false");
    expect(chevron.attributes("title")).toBe("Show sub-sessions (2)");
    await chevron.trigger("click");
    expect(wrapper.emitted("toggle")).toHaveLength(1);
    expect(wrapper.emitted("open")).toBeUndefined();

    await row.trigger("keydown", { key: "ArrowLeft" });
    expect(wrapper.emitted("toggle")).toHaveLength(1);
    await row.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("toggle")).toHaveLength(2);

    await wrapper.setProps({ expanded: true });
    expect(row.attributes("aria-expanded")).toBe("true");
    expect(chevron.get("svg").classes()).toContain("rotate-90");
  });

  it("draws one tree line from the parent down to its last sub-session", async () => {
    const wrapper = mountItem(session, { subSessionCount: 3 });
    const line = () =>
      wrapper.get<HTMLElement>('[data-slot="session-tree-line"]').element;
    expect(line().style.height).toBe("0px");

    await wrapper.setProps({ expanded: true });
    expect(line().style.height).toBe("calc(3 * 2rem - 1.125rem)");

    const child = mountItem(session, { depth: 1 });
    expect(child.find('[data-slot="session-tree-line"]').exists()).toBe(false);
  });

  it("toggles sub-sessions when the open session's row is clicked again", async () => {
    const wrapper = mountItem(session, { subSessionCount: 2 });
    const row = wrapper.get('[data-slot="sidebar-menu-sub-button"]');

    await row.trigger("click");
    expect(wrapper.emitted("open")).toHaveLength(1);
    expect(wrapper.emitted("toggle")).toBeUndefined();

    await wrapper.setProps({ isActive: true });
    await row.trigger("click");
    expect(wrapper.emitted("open")).toHaveLength(1);
    expect(wrapper.emitted("toggle")).toHaveLength(1);
  });

  it("keeps the status mark beside the row in view while it folds", async () => {
    const animation = { cancel: vi.fn(), onfinish: undefined as unknown };
    const animate = vi.fn(() => animation);
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "animate",
    );
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value: animate,
    });
    try {
      const wrapper = mountItem(session, { depth: 1, motion: "enter" });
      const style = (wrapper.element as HTMLElement).style;
      expect(animate).toHaveBeenCalledTimes(1);
      // The mark sits outside the row's box; only the height may be clipped.
      expect(style.overflowY).toBe("clip");
      expect(style.overflowX).toBe("");
      (animation.onfinish as () => void)();
      expect(style.overflowY).toBe("");

      await wrapper.setProps({ motion: "leave" });
      expect(animate).toHaveBeenCalledTimes(2);
      expect(style.overflowY).toBe("clip");
      expect(style.overflowX).toBe("");
    } finally {
      if (original)
        Object.defineProperty(HTMLElement.prototype, "animate", original);
      else Reflect.deleteProperty(HTMLElement.prototype, "animate");
    }
  });

  it("makes a row folding out of the list unreachable", async () => {
    const wrapper = mountItem();
    expect(wrapper.attributes("inert")).toBeUndefined();
    await wrapper.setProps({ motion: "leave" });
    expect(wrapper.attributes("inert")).toBeDefined();
    expect(wrapper.classes()).toContain("pointer-events-none");
  });
});

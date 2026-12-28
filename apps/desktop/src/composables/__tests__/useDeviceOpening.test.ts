import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAppI18n } from "@/app/i18n";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useDeviceOpeningStore } from "@/stores/deviceOpening";
import { useProjectStore } from "@/stores/project";
import { useDeviceOpening } from "../useDeviceOpening";

const takeOpening = vi.fn();

beforeEach(() => {
  setActivePinia(createPinia());
  takeOpening.mockReset();
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { sessionMoves: { takeOpening } },
  });
  vi.spyOn(useProjectStore(), "ensureOpen").mockResolvedValue(
    undefined as never,
  );
});

async function start(address: string) {
  const view = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", name: "workspace", component: view }],
  });
  await router.push(address);
  let show!: () => Promise<void>;
  mount(
    defineComponent({
      setup() {
        show = useDeviceOpening();
        return () => h("div");
      },
    }),
    { global: { plugins: [router, createAppI18n("en-US")] } },
  );
  await show();
  await flushPromises();
  return router;
}

it("opens the conversation and forgets the request", async () => {
  takeOpening.mockResolvedValue({
    kind: "session",
    projectId: "project",
    sessionId: "one",
  });
  const router = await start("/?opening=x");
  expect(takeOpening).toHaveBeenCalledWith("x");
  expect(router.currentRoute.value.query.opening).toBeUndefined();
  expect(useContentTabsStore().tabs).toContainEqual(
    expect.objectContaining({ sessionId: "one", projectId: "project" }),
  );
});

it("puts a draft of an unknown project in No Project", async () => {
  const attachment = { path: "/tmp/a", name: "a" };
  takeOpening.mockResolvedValue({
    kind: "draft",
    text: "Hello",
    approvalMode: "autonomous",
    attachments: [attachment],
  });
  const router = await start("/?opening=x");
  const tabs = useContentTabsStore();
  const id = router.currentRoute.value.query.tab as string;
  expect(tabs.tabs.find((tab) => tab.id === id)).toMatchObject({
    projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
    state: "draft",
  });
  expect(tabs.attachmentsFor(id)).toEqual([attachment]);
  expect(tabs.draftApprovalModeFor(id)).toBe("autonomous");
  expect(useDeviceOpeningStore().takeText(id)).toBe("Hello");
  expect(useDeviceOpeningStore().takeText(id)).toBeUndefined();
});

it("does nothing in an ordinary window", async () => {
  await start("/");
  expect(takeOpening).not.toHaveBeenCalled();
});

import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createAppI18n } from "@/app/i18n";
import type { PineSessionSummary } from "@/shared/sessions";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";
import { useSessionFork } from "../useSessionFork";

vi.mock("@/composables/useContentTabNavigation", () => ({
  useContentTabNavigation: () => ({
    openSession: (session: PineSessionSummary, projectId: string) =>
      useContentTabsStore().openSession(session, projectId),
  }),
}));

const summary = (id: string, extra: Partial<PineSessionSummary> = {}) => ({
  id,
  createdAt: "2026-12-30T00:00:00.000Z",
  updatedAt: "2026-12-30T00:00:00.000Z",
  messageCount: 1,
  ...extra,
});

describe("useSessionFork", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("names the copy and opens it beside the original's tab", async () => {
    const tabs = useContentTabsStore();
    const first = summary("a", { preview: "Plan\nthe trip" });
    tabs.openSession(first, "p1");
    tabs.openSession(summary("b", { name: "Other" }), "p1");
    const project = { id: "p1" };
    const fork = vi.spyOn(useSessionStore(), "forkSession").mockResolvedValue({
      session: summary("copy", { name: "Plan the trip (copy)" }),
      project: project as never,
    });
    const replace = vi
      .spyOn(useProjectStore(), "replaceProject")
      .mockImplementation(() => undefined);
    let forkSession!: ReturnType<typeof useSessionFork>["forkSession"];
    mount(
      defineComponent({
        setup() {
          ({ forkSession } = useSessionFork());
          return () => h("div");
        },
      }),
      { global: { plugins: [createAppI18n("en-US")] } },
    );

    await forkSession(first);
    await flushPromises();

    expect(fork).toHaveBeenCalledWith("a", "Plan the trip (copy)");
    expect(replace).toHaveBeenCalledWith(project);
    expect(
      tabs.tabs.flatMap((tab) =>
        tab.kind === "session" && tab.state === "bound" ? [tab.sessionId] : [],
      ),
    ).toEqual(["a", "copy", "b"]);
  });
});

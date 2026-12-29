import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { Select } from "@/components/ui/select";
import { LONG_CONTEXT_TOKENS } from "@/shared/longContext";
import type { PineThinkingLevel } from "@/shared/models";
import type { PineContextUsage } from "@/shared/sessions";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useAppearanceStore } from "@/stores/appearance";
import { useModelsStore } from "@/stores/models";
import { useSessionStore } from "@/stores/session";
import ContextUsageIndicator from "../ContextUsageIndicator.vue";

const passthroughStub = { template: "<div><slot /></div>" };

async function mountWithCost(
  cost: number,
  responseSpeed: number | null = null,
) {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      loadSessionMessages: vi.fn().mockResolvedValue({ messages: [] }),
      resumeSession: vi.fn().mockResolvedValue({
        session: {
          id: "session-cost",
          createdAt: "2026-09-07T12:00:00.000Z",
          updatedAt: "2026-09-07T12:00:00.000Z",
          messageCount: 2,
        },
        contextUsage: {
          tokens: 12_800,
          contextWindow: 128_000,
          percent: 10,
          cost,
          cacheHitRate: null,
          responseSpeed,
        },
      }),
    },
  });
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useSessionStore();
  await store.resume("project-1", "session-cost");
  const wrapper = mount(ContextUsageIndicator, {
    global: {
      plugins: [pinia, createAppI18n("en-US")],
      stubs: {
        Popover: passthroughStub,
        PopoverContent: passthroughStub,
        PopoverTrigger: passthroughStub,
      },
    },
  });
  return { wrapper, store };
}

describe("ContextUsageIndicator", () => {
  it("sets this conversation's compaction strategy and follows Settings again", async () => {
    const { wrapper, store } = await mountWithCost(0);
    const save = vi.fn(
      ({ strategy }: { strategy: "passive" | "recommended" | null }) =>
        Promise.resolve({
          session: {
            id: "session-cost",
            createdAt: "2026-09-07T12:00:00.000Z",
            updatedAt: "2026-09-07T12:00:00.000Z",
            messageCount: 2,
            ...(strategy ? { compactionStrategy: strategy } : {}),
          },
        }),
    );
    Object.assign(window.pine, { setSessionCompactionStrategy: save });
    const select = wrapper.getComponent(Select);
    expect(select.props("modelValue")).toBe("settings");
    select.vm.$emit("update:modelValue", "passive");
    await flushPromises();
    expect(save).toHaveBeenLastCalledWith({
      projectId: "project-1",
      sessionId: "session-cost",
      strategy: "passive",
    });
    expect(store.activeCompactionStrategy).toBe("passive");
    expect(select.props("modelValue")).toBe("passive");
    select.vm.$emit("update:modelValue", "settings");
    await flushPromises();
    expect(save.mock.lastCall?.[0].strategy).toBeNull();
    expect(select.props("modelValue")).toBe("settings");

    await wrapper.setProps({ assistant: true });
    expect(wrapper.findComponent(Select).exists()).toBe(false);
  });

  it("tells the conversation's cost but not Octavo's usage", async () => {
    const { wrapper, store } = await mountWithCost(0.25);
    const usage = vi.fn();
    Object.assign(window.pine, { aldineAccount: { usage } });
    useAldineAccountStore().status = { state: "signed-in" };
    (wrapper.vm as unknown as { isOpen: boolean }).isOpen = true;
    for (const providerId of ["octavo-account", "octavo"]) {
      useModelsStore().setSessionSelection("session-cost", {
        providerId,
        modelId: "m1",
      } as never);
      await flushPromises();
      expect(wrapper.text()).not.toContain("Octavo");
      expect(wrapper.get('[data-testid="cost-section"]').text()).toContain(
        "$0.25",
      );
    }
    expect(usage).not.toHaveBeenCalled();

    store.setCostLimit("session-cost", 0.1);
    await flushPromises();
    expect(store.isCostLimitReached("session-cost")).toBe(true);
    store.setCostLimit("session-cost", null);
  });

  it("shows the share of the context in use on a dial", async () => {
    const { wrapper, store } = await mountWithCost(0.25);
    const dial = wrapper.get('[role="meter"]');
    expect(dial.attributes("aria-label")).toBe("Context usage");
    expect(dial.attributes("aria-valuetext")).toBe("10.0%");
    expect(dial.classes()).not.toContain("text-destructive");
    await vi.waitFor(() => expect(dial.text()).toBe("10.0%"), 3000);

    const state = store.stateFor("session-cost");
    state.contextUsage = { ...state.contextUsage!, percent: 80 };
    await flushPromises();
    expect(dial.attributes("aria-valuenow")).toBe("80");
    expect(dial.classes()).toContain("text-destructive");
    // Compaction leaves it unknown until the next reply.
    state.contextUsage = { ...state.contextUsage, percent: null };
    await flushPromises();
    expect(dial.attributes("aria-valuenow")).toBeUndefined();
    expect(dial.text()).toBe("Unknown");
  });

  it("allows the active session to be compacted manually", async () => {
    const compactSession = vi.fn().mockResolvedValue({ compacted: true });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        compactSession,
        loadSessionMessages: vi.fn().mockResolvedValue({ messages: [] }),
        resumeSession: vi.fn().mockResolvedValue({
          session: {
            id: "session-1",
            createdAt: "2026-09-07T12:00:00.000Z",
            updatedAt: "2026-09-07T12:00:00.000Z",
            messageCount: 2,
          },
          contextUsage: {
            tokens: 64_000,
            contextWindow: 128_000,
            percent: 50,
            cost: 0.25,
            cacheHitRate: 75.5,
            responseSpeed: null,
          },
        }),
      },
    });
    const pinia = createPinia();
    setActivePinia(pinia);
    await useSessionStore().resume("project-1", "session-1");

    const wrapper = mount(ContextUsageIndicator, {
      global: {
        plugins: [pinia, createAppI18n("zh-CN")],
        stubs: {
          Popover: passthroughStub,
          PopoverContent: passthroughStub,
          PopoverTrigger: passthroughStub,
        },
      },
    });

    expect(wrapper.text()).toContain("64,000");
    expect(wrapper.text()).toContain("缓存命中率");
    expect(wrapper.text()).toContain("75.5%");
    await wrapper
      .get('[data-testid="compact-context-button"]')
      .trigger("click");
    await flushPromises();

    expect(compactSession).toHaveBeenCalledOnce();
  });

  it("hides cache hit rate when the provider does not report it", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({ messages: [] }),
        resumeSession: vi.fn().mockResolvedValue({
          session: {
            id: "session-2",
            createdAt: "2026-09-07T12:00:00.000Z",
            updatedAt: "2026-09-07T12:00:00.000Z",
            messageCount: 2,
          },
          contextUsage: {
            tokens: 64_000,
            contextWindow: 128_000,
            percent: 50,
            cost: 0.25,
            cacheHitRate: null,
            responseSpeed: null,
          },
        }),
      },
    });
    const pinia = createPinia();
    setActivePinia(pinia);
    await useSessionStore().resume("project-1", "session-2");

    const wrapper = mount(ContextUsageIndicator, {
      global: {
        plugins: [pinia, createAppI18n("zh-CN")],
        stubs: {
          Popover: passthroughStub,
          PopoverContent: passthroughStub,
          PopoverTrigger: passthroughStub,
        },
      },
    });

    expect(wrapper.text()).not.toContain("缓存命中率");
  });

  it("sets and clears a session cost limit", async () => {
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        loadSessionMessages: vi.fn().mockResolvedValue({ messages: [] }),
        resumeSession: vi.fn().mockResolvedValue({
          session: {
            id: "session-limit",
            createdAt: "2026-09-07T12:00:00.000Z",
            updatedAt: "2026-09-07T12:00:00.000Z",
            messageCount: 2,
          },
          contextUsage: {
            tokens: 1_000,
            contextWindow: 128_000,
            percent: 1,
            cost: 0.25,
            cacheHitRate: null,
            responseSpeed: null,
          },
        }),
      },
    });
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useSessionStore();
    await store.resume("project-1", "session-limit");

    const wrapper = mount(ContextUsageIndicator, {
      global: {
        plugins: [pinia, createAppI18n("zh-CN")],
        stubs: {
          Popover: passthroughStub,
          PopoverContent: passthroughStub,
          PopoverTrigger: passthroughStub,
        },
      },
    });

    expect(
      wrapper.get('[data-testid="cost-limit-field"]').attributes("inert"),
    ).toBeDefined();
    await wrapper.get('[data-testid="cost-limit-toggle"]').trigger("click");
    expect(store.costLimitFor("session-limit")).toBe(5);

    const input = wrapper.get('[data-testid="cost-limit-input"]');
    await input.setValue("2");
    await input.trigger("blur");
    expect(store.costLimitFor("session-limit")).toBe(2);
    expect(wrapper.text()).toContain("$2.00");

    await wrapper.get('[data-testid="cost-limit-toggle"]').trigger("click");
    expect(store.costLimitFor("session-limit")).toBeNull();
    store.setCostLimit("session-limit", null);
  });

  it.each([
    [82.4, "≈ 82 tok/s"],
    [7.25, "≈ 7.3 tok/s"],
  ])("shows a response speed of %d", async (speed, expected) => {
    const { wrapper } = await mountWithCost(0, speed);
    const row = wrapper.get('[data-testid="response-speed"]');
    expect(row.get("dt").text()).toBe("Response speed");
    expect(row.get("dd").text()).toBe(expected);
  });

  it("hides the response speed when it could not be measured", async () => {
    const { wrapper } = await mountWithCost(0);
    expect(wrapper.find('[data-testid="response-speed"]').exists()).toBe(false);
  });

  it("shows the session cost beside the percentage", async () => {
    const { wrapper } = await mountWithCost(0.4249);
    const trigger = wrapper.get('[data-slot="context-usage-trigger"]');
    expect(trigger.text()).toContain("10%");
    expect(
      trigger.get('[data-testid="context-usage-trigger-cost"]').text(),
    ).toBe("$0.42");
  });

  it("keeps the percentage and cost in the trigger's accessible name", async () => {
    const { wrapper } = await mountWithCost(0.4249);
    const trigger = wrapper.get('[data-slot="context-usage-trigger"]');
    // A narrow composer footer hides these two by their slots.
    expect(trigger.get('[data-slot="context-usage-percent"]').text()).toBe(
      "10%",
    );
    const cost = trigger.get('[data-slot="context-usage-cost"]');
    // The bar between them hides with the cost and is not read out.
    expect(
      cost.get('[data-slot="context-usage-divider"]').attributes("aria-hidden"),
    ).toBe("true");
    expect(trigger.attributes("aria-label")).toBe("Context usage, 10%, $0.42");
  });

  it("marks the cost of a DeepSeek model during its peak hours", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    try {
      vi.setSystemTime(new Date("2026-12-18T11:59:50+08:00"));
      const { wrapper } = await mountWithCost(0.42);
      const badges = () =>
        ["context-usage-trigger-peak", "cost-peak"].map((id) =>
          wrapper.find(`[data-testid="${id}"]`).exists(),
        );
      const models = useModelsStore();
      const select = async (modelId: string, providerId = "any") => {
        models.setSessionSelection("session-cost", {
          providerId,
          modelId,
          thinkingLevel: "off",
        });
        await flushPromises();
      };
      await select("gpt-6");
      expect(badges()).toEqual([false, false]);
      // Octavo charges the lower price at every hour.
      await select("deepseek-v4.1-flash", "octavo-account");
      expect(badges()).toEqual([false, false]);
      await select("deepseek-v4.1-flash:fast");
      expect(badges()).toEqual([true, true]);
      expect(
        wrapper
          .get('[data-slot="context-usage-trigger"]')
          .attributes("aria-label"),
      ).toBe("Context usage, 10%, $0.42, Peak");
      expect(wrapper.get('[data-testid="cost-peak-description"]').text()).toBe(
        "DeepSeek charges double at this time of day.",
      );
      // It goes by itself when the peak ends.
      await vi.advanceTimersByTimeAsync(15_000);
      expect(badges()).toEqual([false, false]);
      expect(
        wrapper.find('[data-testid="cost-peak-description"]').exists(),
      ).toBe(false);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows tiny costs as less than one cent", async () => {
    const { wrapper } = await mountWithCost(0.0004);
    expect(
      wrapper.get('[data-testid="context-usage-trigger-cost"]').text(),
    ).toBe("<$0.01");
  });

  it("hides the cost when nothing has been charged", async () => {
    const { wrapper } = await mountWithCost(0);
    expect(
      wrapper.find('[data-testid="context-usage-trigger-cost"]').exists(),
    ).toBe(false);
  });

  it("hides the cost beside the percentage when Show cost is off", async () => {
    const { wrapper } = await mountWithCost(0.4249);
    const appearanceStore = useAppearanceStore();
    appearanceStore.setShowCost(false);
    await flushPromises();
    try {
      const trigger = wrapper.get('[data-slot="context-usage-trigger"]');
      expect(trigger.find('[data-slot="context-usage-cost"]').exists()).toBe(
        false,
      );
      expect(trigger.attributes("aria-label")).toBe("Context usage, 10%");
      // The popover still shows the conversation cost.
      expect(wrapper.get('[data-testid="cost-section"]').text()).toContain(
        "$0.42",
      );
    } finally {
      appearanceStore.setShowCost(true);
    }
  });

  describe("the cache expired badge", () => {
    const REPLIED_AT = Date.parse("2026-12-28T12:00:00.000Z");
    const octavo = { providerId: "octavo-account", modelId: "fish-1" };
    const other = { providerId: "anthropic", modelId: "opus" };
    const LABEL = "Context usage, 10%, $0.42";

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
      vi.setSystemTime(REPLIED_AT);
    });
    afterEach(() => vi.useRealTimers());

    async function mountWithCache(
      expiresAt: number | null,
      {
        reader = octavo,
        selected,
        tokens = 12_800,
        cost = 0.42,
      }: {
        reader?: typeof octavo;
        selected?: typeof octavo;
        tokens?: number;
        cost?: number;
      } = {},
    ) {
      const mounted = await mountWithCost(cost);
      const { store, wrapper } = mounted;
      const select = async (
        model: typeof octavo,
        thinkingLevel: PineThinkingLevel = "off",
      ) => {
        useModelsStore().setSessionSelection("session-cost", {
          ...model,
          thinkingLevel,
        });
        await flushPromises();
      };
      const reply = async (
        promptCache: PineContextUsage["promptCache"],
      ): Promise<void> => {
        const state = store.stateFor("session-cost");
        state.contextUsage = { ...state.contextUsage!, tokens, promptCache };
        await flushPromises();
      };
      await reply({ ...reader, expiresAt });
      await select(selected ?? reader);
      const description = () =>
        wrapper.find('[data-testid="context-cache-description"]');
      const shows = () => {
        const shown = ["context-usage-trigger-cache", "context-cache"].map(
          (id) => wrapper.find(`[data-testid="${id}"]`).exists(),
        );
        expect(shown[0]).toBe(shown[1]);
        expect(description().exists()).toBe(shown[0]);
        return shown[0];
      };
      const label = () =>
        wrapper
          .get('[data-slot="context-usage-trigger"]')
          .attributes("aria-label");
      return { ...mounted, description, label, reply, select, shows };
    }

    it("appears by itself when Octavo's cache runs out, until a message is sent", async () => {
      const { label, reply, shows, store, wrapper } = await mountWithCache(
        REPLIED_AT + 300_000,
      );
      await vi.advanceTimersByTimeAsync(285_000);
      expect(shows()).toBe(false);
      expect(label()).toBe(LABEL);
      await vi.advanceTimersByTimeAsync(15_000);
      expect(shows()).toBe(true);
      expect(label()).toBe(`${LABEL}, Cache expired`);
      // Only an icon here; the words are in the popover.
      expect(
        wrapper.get('[data-slot="context-usage-trigger"]').text(),
      ).not.toContain("Cache expired");
      expect(wrapper.get('[data-testid="context-cache"]').text()).toBe(
        "Cache expired",
      );

      const state = store.stateFor("session-cost");
      state.isRunning = true;
      await flushPromises();
      expect(shows()).toBe(false);
      await reply({ ...octavo, expiresAt: Date.now() + 300_000 });
      state.isRunning = false;
      await flushPromises();
      expect(shows()).toBe(false);
      wrapper.unmount();
    });

    it("shows at once in a conversation opened again later", async () => {
      const { description, shows, wrapper } = await mountWithCache(
        REPLIED_AT - 1,
      );
      expect(shows()).toBe(true);
      expect(description().text()).toContain("has been idle");
      wrapper.unmount();
    });

    it("shows without a cost", async () => {
      const { label, shows, wrapper } = await mountWithCache(REPLIED_AT - 1, {
        cost: 0,
      });
      expect(shows()).toBe(true);
      expect(label()).toBe("Context usage, 10%, Cache expired");
      wrapper.unmount();
    });

    it("never runs out without a cache, or with another provider", async () => {
      const { reply, select, shows, wrapper } = await mountWithCache(null);
      await vi.advanceTimersByTimeAsync(3_600_000);
      expect(shows()).toBe(false);
      await reply({ ...other, expiresAt: null });
      await select(other);
      expect(shows()).toBe(false);
      await reply(null);
      expect(shows()).toBe(false);
      wrapper.unmount();
    });

    it("shows for another model in a long conversation, and goes on switching back", async () => {
      const { description, select, shows, wrapper } = await mountWithCache(
        null,
        {
          reader: other,
          tokens: LONG_CONTEXT_TOKENS,
        },
      );
      expect(shows()).toBe(false);
      await select({ ...other, modelId: "sonnet" });
      expect(shows()).toBe(true);
      expect(description().text()).toMatch(/^The new model .* cost more\.$/);
      await select(octavo);
      expect(shows()).toBe(true);
      expect(description().text()).toMatch(/^The new model .* allowance\.$/);
      await select(other);
      expect(shows()).toBe(false);
      wrapper.unmount();
    });

    it.each([
      [undefined, "high", "low", true],
      [undefined, "high", "high", false],
      ["all", "high", "off", false],
      ["thinking", "high", "low", false],
      ["thinking", "high", "off", true],
      ["thinking", "off", "high", true],
    ] as const)(
      "with a cache kept across %s levels, from %s to %s: %s",
      async (cacheKeptAcrossLevels, before, after, expected) => {
        const { description, reply, select, shows, wrapper } =
          await mountWithCache(null, {
            reader: other,
            tokens: LONG_CONTEXT_TOKENS,
          });
        useModelsStore().catalog = {
          providers: [],
          models: [
            { id: other.modelId, ...other, cacheKeptAcrossLevels } as never,
          ],
        };
        await reply({ ...other, thinkingLevel: before, expiresAt: null });
        await select(other, after);
        expect(shows()).toBe(expected);
        if (expected)
          expect(description().text()).toMatch(
            /^The reasoning effort .* cost more\.$/,
          );
        await select(other, before);
        expect(shows()).toBe(false);
        wrapper.unmount();
      },
    );

    it("stays away for another effort in a short conversation", async () => {
      const { reply, select, shows, wrapper } = await mountWithCache(null, {
        tokens: LONG_CONTEXT_TOKENS - 1,
      });
      await reply({ ...octavo, thinkingLevel: "high", expiresAt: null });
      await select(octavo, "low");
      expect(shows()).toBe(false);
      wrapper.unmount();
    });

    it("stays away for another model in a short conversation", async () => {
      const { shows, wrapper } = await mountWithCache(REPLIED_AT + 300_000, {
        selected: { ...octavo, modelId: "fish-2" },
        tokens: LONG_CONTEXT_TOKENS - 1,
      });
      expect(shows()).toBe(false);
      wrapper.unmount();
    });
  });
});

import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { useAppearanceStore } from "@/stores/appearance";
import { useModelsStore } from "@/stores/models";
import { useSessionStore } from "@/stores/session";
import ContextUsageIndicator from "../ContextUsageIndicator.vue";

const passthroughStub = { template: "<div><slot /></div>" };

async function mountWithCost(cost: number) {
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

  it("shows the Octavo limit only while the conversation uses Octavo", async () => {
    const { wrapper } = await mountWithCost(0.25);
    const getOctavoUsage = vi.fn().mockResolvedValue({
      status: "ready",
      usage: { spent: 12.5, limit: 50, resetAt: "2027-01-15T12:00:00.000Z" },
    });
    Object.assign(window.pine, { getOctavoUsage });
    const select = (providerId: string) =>
      useModelsStore().setSessionSelection("session-cost", {
        providerId,
        modelId: "GPT-6.3 Astra",
        thinkingLevel: "high",
      });

    select("openai");
    (wrapper.vm as unknown as { isOpen: boolean }).isOpen = true;
    await flushPromises();
    expect(wrapper.find('[data-testid="octavo-section"]').exists()).toBe(false);
    expect(getOctavoUsage).not.toHaveBeenCalled();

    select("octavo");
    await flushPromises();
    expect(getOctavoUsage).toHaveBeenCalledOnce();
    expect(wrapper.get('[data-testid="octavo-usage-amount"]').text()).toMatch(
      /\$12\.50\s*\/\s*\$50\.00/,
    );
    expect(wrapper.get('[data-testid="octavo-section"]').text()).toContain(
      "Resets Jan 15, 2027",
    );
  });

  describe("Octavo's limits by model", () => {
    const modelBudgets = [
      { model: "model-a", limit: 10, spent: 2.5, remaining: 7.5 },
      { model: "model-b", limit: 5, spent: 5, remaining: 0 },
    ];
    const total = { limit: 50, resetAt: "2027-01-15T12:00:00.000Z" };

    async function mountWithUsage(usage: object) {
      const { wrapper } = await mountWithCost(0.25);
      Object.assign(window.pine, {
        getOctavoUsage: vi.fn().mockResolvedValue({ status: "ready", usage }),
      });
      useModelsStore().setSessionSelection("session-cost", {
        providerId: "octavo",
        modelId: "model-a",
        thinkingLevel: "high",
      });
      (wrapper.vm as unknown as { isOpen: boolean }).isOpen = true;
      await flushPromises();
      return wrapper.get('[data-testid="octavo-section"]');
    }
    const TRIGGER = '[data-testid="octavo-model-budgets-trigger"]';

    it("shows only the amount used when the key has no total limit", async () => {
      const section = await mountWithUsage({
        spent: 7.5,
        limit: null,
        resetAt: total.resetAt,
        modelBudgets,
      });
      expect(section.get('[data-testid="octavo-usage-amount"]').text()).toBe(
        "$7.50",
      );
      expect(section.get(TRIGGER).text()).toContain("Octavo usage");
      expect(section.text()).not.toContain("No limit");
      expect(section.text()).not.toContain("Resets Jan");
    });

    it("keeps the total, its bar and reset beside the row's submenu", async () => {
      const section = await mountWithUsage({
        ...total,
        spent: 12.5,
        modelBudgets,
      });
      expect(section.get(TRIGGER).text()).toMatch(/\$12\.50\s*\/\s*\$50\.00/);
      expect(section.find('[data-slot="progress"]').exists()).toBe(true);
      expect(section.text()).toContain("Resets Jan 15, 2027");
    });

    it("has nothing to open without limits by model", async () => {
      const section = await mountWithUsage({ spent: 3, limit: null });
      expect(section.find(TRIGGER).exists()).toBe(false);
      expect(section.text()).toContain("No limit");
    });
  });
});

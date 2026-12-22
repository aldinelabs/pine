import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import OctavoLimitsMenu from "@/components/octavo/OctavoLimitsMenu.vue";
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
  it("shows what an Aldine Account's conversation cost beside the plan's share", async () => {
    const { wrapper, store } = await mountWithCost(0.25);
    useModelsStore().setSessionSelection("session-cost", {
      providerId: "octavo-account",
      modelId: "m1",
    } as never);
    const account = useAldineAccountStore();
    account.status = { state: "signed-in" };
    await flushPromises();
    const section = wrapper.get('[data-testid="octavo-allowance-section"]');
    expect(section.find('[data-slot="skeleton"]').exists()).toBe(true);
    account.usage = {
      plan: "pro",
      windows: [
        { id: "month", usedPercent: 20, resetsAt: null },
        { id: "week", usedPercent: 63, resetsAt: "2027-01-04T00:00:00.000Z" },
      ],
      subscription: null,
    };
    await flushPromises();
    expect(section.get('[data-testid="octavo-allowance-percent"]').text()).toBe(
      "63%",
    );
    expect(section.text()).toContain("Weekly allowance · Resets");
    expect(section.text()).not.toContain("Credits left");
    account.usage = {
      ...account.usage,
      windows: [{ id: "week", usedPercent: 100, resetsAt: null }],
      credits: 1_250,
    };
    await flushPromises();
    expect(section.text()).toContain("Credits left: 1,250");
    // Credits pay for what follows, so nothing here may stop it.
    expect(store.isCostLimitReached("session-cost")).toBe(false);
    expect(wrapper.get('[data-testid="cost-section"]').text()).toContain(
      "$0.25",
    );
    expect(
      wrapper.get('[data-testid="context-usage-trigger-cost"]').text(),
    ).toBe("$0.25");
    // The plan itself is told in shares and credits.
    expect(section.text()).not.toContain("$");
    expect(wrapper.find('[data-testid="octavo-section"]').exists()).toBe(false);

    account.usage = {
      plan: "free",
      closed: true,
      windows: [{ id: "week", usedPercent: 100, resetsAt: null }],
      subscription: null,
    };
    await flushPromises();
    expect(section.text()).toContain("Free is not open to new accounts");
    expect(section.text()).not.toContain("100%");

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
      for (const octavo of ["octavo-account", "octavo"]) {
        await select("deepseek-v4.1-flash", octavo);
        expect(badges()).toEqual([false, false]);
      }
      await select("deepseek-v4.1-flash:fast");
      expect(badges()).toEqual([true, true]);
      expect(
        wrapper
          .get('[data-slot="context-usage-trigger"]')
          .attributes("aria-label"),
      ).toBe("Context usage, 10%, $0.42, Peak");
      // It goes by itself when the peak ends.
      await vi.advanceTimersByTimeAsync(15_000);
      expect(badges()).toEqual([false, false]);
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
      "Resets Jan 15",
    );
  });

  describe("Octavo's limits by model", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-31T12:00") });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const modelBudgets = [
      {
        model: "model-a",
        limit: 10,
        spent: 2.5,
        remaining: 7.5,
        resetAt: "2027-02-20T12:00:00.000Z",
      },
      { model: "model-b", limit: 5, spent: 5, remaining: 0 },
    ];
    const key = { spent: 12.5, resetAt: "2027-01-15T12:00:00.000Z" };

    async function mountWithUsage(usage: object, modelId: string) {
      const { wrapper } = await mountWithCost(0.25);
      Object.assign(window.pine, {
        getOctavoUsage: vi.fn().mockResolvedValue({ status: "ready", usage }),
      });
      const select = async (id: string) => {
        useModelsStore().setSessionSelection("session-cost", {
          providerId: "octavo",
          modelId: id,
          thinkingLevel: "high",
        });
        await flushPromises();
      };
      (wrapper.vm as unknown as { isOpen: boolean }).isOpen = true;
      await select(modelId);
      const section = wrapper.get('[data-testid="octavo-section"]');
      return {
        section,
        select,
        amount: () =>
          section
            .get('[data-testid="octavo-usage-amount"]')
            .text()
            .replace(/\s+/g, " "),
        details: () => {
          const line = section.find('[data-testid="octavo-usage-details"]');
          return line.exists() ? line.text() : null;
        },
        menu: () => section.findComponent(OctavoLimitsMenu),
      };
    }

    it("shows the used amount and limit of the conversation's model", async () => {
      const { section, select, amount, details, menu } = await mountWithUsage(
        { ...key, limit: null, modelBudgets },
        "model-a",
      );
      expect(amount()).toBe("$2.50 / $10.00");
      expect(details()).toBe("Current model · Resets Feb 20");
      // The stubbed submenu is always open: its bars, and the row's own.
      expect(section.findAll('[data-slot="progress"]')).toHaveLength(3);
      // The whole section opens the limits, its bar and details included.
      const trigger = section.get(
        '[data-testid="octavo-model-budgets-trigger"]',
      );
      expect(trigger.find('[data-slot="octavo-usage-bar"]').exists()).toBe(
        true,
      );
      expect(trigger.text()).toContain("Current model · Resets Feb 20");
      expect(menu().props("total")).toBeUndefined();

      await select("model-b");
      expect(amount()).toBe("$5.00 / $5.00");
      expect(details()).toBe("Current model");
      expect(
        section.get('[data-testid="octavo-usage-amount"]').classes(),
      ).toContain("text-destructive");
    });

    it("shows the limit a model shares under a pattern", async () => {
      const { amount, details } = await mountWithUsage(
        {
          ...key,
          limit: null,
          modelBudgets: [{ model: "gpt-*", limit: 8, spent: 3, remaining: 5 }],
        },
        "gpt-x",
      );
      expect(amount()).toBe("$3.00 / $8.00");
      expect(details()).toBe("Current model");
    });

    it("shows only the key's amount for a model without a limit", async () => {
      const { section, amount, details, menu } = await mountWithUsage(
        { ...key, limit: null, modelBudgets },
        "model-c",
      );
      expect(amount()).toBe("$12.50");
      expect(details()).toBeNull();
      expect(section.findAll('[data-slot="progress"]')).toHaveLength(2);
      expect(menu().exists()).toBe(true);
    });

    it("shows whichever limit is used most", async () => {
      const { select, amount, details, menu } = await mountWithUsage(
        { ...key, limit: 50, modelBudgets },
        "model-a",
      );
      // Both a quarter used: the key's own comes first.
      expect(amount()).toBe("$12.50 / $50.00");
      expect(details()).toBe("Whole key · Resets Jan 15");
      expect(menu().props("total")).toBeUndefined();

      await select("model-b");
      expect(amount()).toBe("$5.00 / $5.00");
      expect(menu().props("total")).toMatchObject({
        spent: 12.5,
        limit: 50,
        remaining: 37.5,
      });

      await select("model-c");
      expect(amount()).toBe("$12.50 / $50.00");
      expect(details()).toBe("Resets Jan 15");
    });

    it("shows the key's own limit once that is used up", async () => {
      const { amount, details } = await mountWithUsage(
        { ...key, limit: 12.5, modelBudgets },
        "model-a",
      );
      expect(amount()).toBe("$12.50 / $12.50");
      expect(details()).toBe("Whole key · Resets Jan 15");
    });

    const budgetWindows = [
      {
        resetPeriod: "5h",
        limit: 5,
        spent: 1,
        remaining: 4,
        resetAt: new Date("2026-12-31T15:30").toISOString(),
      },
      { resetPeriod: "7d", limit: 20, spent: 10, remaining: 10 },
    ];

    it("shows the most used window of a key without a total", async () => {
      const { amount, details, menu } = await mountWithUsage(
        { ...key, limit: null, budgetWindows },
        "model-a",
      );
      expect(amount()).toBe("$10.00 / $20.00");
      expect(details()).toBe("Limit window: 7 days");
      expect(menu().props("windows")).toHaveLength(2);
    });

    it("does not open a menu that only repeats the one window", async () => {
      const { amount, details, menu } = await mountWithUsage(
        { ...key, limit: null, budgetWindows: budgetWindows.slice(0, 1) },
        "model-a",
      );
      expect(amount()).toBe("$1.00 / $5.00");
      // Within a day the time says it, and shortly.
      expect(details()).toMatch(/^Limit window: 5 hours · Resets 3:30\sPM$/);
      expect(menu().exists()).toBe(false);
    });

    it("shows a used-up window before a total or a model's limit", async () => {
      const [first, second] = budgetWindows;
      const { amount, details, menu } = await mountWithUsage(
        {
          ...key,
          limit: 50,
          modelBudgets,
          budgetWindows: [first, { ...second, spent: 20, remaining: 0 }],
        },
        "model-a",
      );
      expect(amount()).toBe("$20.00 / $20.00");
      expect(details()).toBe("Limit window: 7 days");
      expect(menu().props("total")).toMatchObject({ limit: 50 });
    });

    it("compares windows with the total and the model's limit", async () => {
      const { amount, select, menu } = await mountWithUsage(
        { ...key, limit: 50, modelBudgets, budgetWindows },
        "model-a",
      );
      expect(amount()).toBe("$10.00 / $20.00");
      expect(menu().props("total")).toMatchObject({ limit: 50 });
      await select("model-b");
      // Used up, like no other.
      expect(amount()).toBe("$5.00 / $5.00");
      expect(menu().props("windows")).toHaveLength(2);
    });

    it("has nothing to open without limits by model", async () => {
      const { amount, menu } = await mountWithUsage(
        { spent: 3, limit: null },
        "model-a",
      );
      expect(amount()).toBe("$3.00 / No limit");
      expect(menu().exists()).toBe(false);
    });
  });
});

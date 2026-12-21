import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineModelCatalog } from "@/shared/models";
import type { OctavoUsageResult } from "@/shared/octavo";
import { useModelsStore } from "@/stores/models";
import OctavoSettings from "../OctavoSettings.vue";

const getOctavoUsage = vi.fn<() => Promise<OctavoUsageResult>>();

const catalog = (configured: boolean) =>
  ({
    providers: [
      {
        id: "octavo",
        name: "Octavo",
        configured,
        isCustom: false,
        modelCount: 1,
        authMethods: [{ type: "api_key", label: "Octavo API key" }],
      },
    ],
    models: [
      { id: "GPT-6.3 Astra", name: "GPT-6.3 Astra", providerId: "octavo" },
      { id: "other", name: "Other model", providerId: "openai" },
    ],
  }) as unknown as PineModelCatalog;

function mountSettings(configured: boolean) {
  const pinia = createPinia();
  setActivePinia(pinia);
  useModelsStore().catalog = catalog(configured);
  return mount(OctavoSettings, {
    global: {
      plugins: [pinia, createAppI18n("en-US")],
      stubs: { ProviderAuthDialog: true, AlertDialog: true },
    },
  });
}

beforeEach(() => {
  getOctavoUsage.mockReset();
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { getOctavoUsage },
  });
});

it("asks for a key and shows no figures before one is added", async () => {
  getOctavoUsage.mockResolvedValue({ status: "not-connected" });
  const wrapper = mountSettings(false);
  await flushPromises();
  expect(wrapper.get('[data-testid="octavo-connect"]').text()).toBe("Add key");
  expect(wrapper.find('[data-testid="octavo-usage"]').exists()).toBe(false);
});

it("has no key section when Pine offers no key", async () => {
  getOctavoUsage.mockResolvedValue({ status: "not-connected" });
  const wrapper = mountSettings(false);
  useModelsStore().catalog = { models: [], providers: [] };
  await flushPromises();
  expect(wrapper.find('[data-testid="octavo-key"]').exists()).toBe(false);
  expect(wrapper.find('[data-testid="octavo-connect"]').exists()).toBe(false);
});

it("shows usage, the limit, the reset and the key's models", async () => {
  getOctavoUsage.mockResolvedValue({
    status: "ready",
    usage: {
      keyName: "demo",
      spent: 12.5,
      limit: 50,
      resetPeriod: "30d",
      resetAt: "2027-01-15T12:00:00.000Z",
    },
  });
  const wrapper = mountSettings(true);
  expect(wrapper.find('[data-slot="skeleton"]').exists()).toBe(true);
  await flushPromises();
  const text = (id: string) => wrapper.get(`[data-testid="${id}"]`).text();
  expect(wrapper.text()).toContain("demo");
  expect(text("octavo-used")).toMatch(/\$12\.50\s*\/ \$50\.00/);
  expect(text("octavo-remaining")).toBe("$37.50");
  expect(text("octavo-reset")).toContain("2027");
  expect(text("octavo-reset")).toContain("every 30 days");
  expect(text("octavo-models")).toBe("GPT-6.3 Astra");
  expect(wrapper.find('[data-testid="octavo-model-budgets"]').exists()).toBe(
    false,
  );
});

it("says there is no limit rather than showing zero", async () => {
  getOctavoUsage.mockResolvedValue({
    status: "ready",
    usage: { spent: 3, limit: null },
  });
  const wrapper = mountSettings(true);
  await flushPromises();
  expect(wrapper.get('[data-testid="octavo-remaining"]').text()).toBe(
    "No limit",
  );
  expect(wrapper.find('[data-slot="progress"]').exists()).toBe(false);
  expect(wrapper.find('[data-testid="octavo-reset"]').exists()).toBe(false);
});

it("explains a failed read without inventing a balance", async () => {
  getOctavoUsage.mockResolvedValue({
    status: "failed",
    problem: "not-allowed",
  });
  const wrapper = mountSettings(true);
  await flushPromises();
  expect(wrapper.get('[data-testid="octavo-problem"]').text()).toContain(
    "cannot read its own usage",
  );
  expect(wrapper.find('[data-testid="octavo-used"]').exists()).toBe(false);
});

const modelBudgets = [
  {
    model: "model-b",
    limit: 10,
    spent: 2.5,
    remaining: 7.5,
    resetPeriod: "30d",
    resetAt: "2027-01-15T12:00:00.000Z",
  },
  { model: "model-a", limit: 5, spent: 5, remaining: 0 },
];

it("points to the limits by model when the key has no total limit", async () => {
  getOctavoUsage.mockResolvedValue({
    status: "ready",
    usage: { spent: 7.5, limit: null, modelBudgets },
  });
  const wrapper = mountSettings(true);
  await flushPromises();
  const text = (id: string) => wrapper.get(`[data-testid="${id}"]`).text();
  expect(text("octavo-used")).toBe("$7.50");
  expect(text("octavo-remaining")).toBe(
    "No total limit; see the limits by model below",
  );
  expect(text("octavo-reset")).toBe("Resets by model");

  const rows = wrapper.findAll('[data-testid="octavo-model-budgets"] li');
  expect(rows).toHaveLength(2);
  expect(rows[0].text()).toContain("model-b");
  expect(rows[0].text()).toContain("$7.50 left");
  expect(rows[0].text()).toMatch(/\$2\.50 \/ \$10\.00\s*Resets /);
  expect(rows[0].find(".text-destructive").exists()).toBe(false);
  expect(rows[1].text()).toContain("$0.00 left");
  expect(rows[1].get("p").text()).toBe("$5.00 / $5.00");
  expect(rows[1].find(".text-destructive").exists()).toBe(true);
  expect(wrapper.findAll('[data-slot="progress"]')).toHaveLength(2);
});

it("keeps the total above the limits by model when the key has both", async () => {
  getOctavoUsage.mockResolvedValue({
    status: "ready",
    usage: {
      spent: 12.5,
      limit: 50,
      resetPeriod: "30d",
      resetAt: "2027-01-15T12:00:00.000Z",
      modelBudgets,
    },
  });
  const wrapper = mountSettings(true);
  await flushPromises();
  const text = (id: string) => wrapper.get(`[data-testid="${id}"]`).text();
  expect(text("octavo-used")).toMatch(/\$12\.50\s*\/ \$50\.00/);
  expect(text("octavo-remaining")).toBe("$37.50");
  expect(text("octavo-reset")).toContain("every 30 days");
  expect(wrapper.findAll('[data-slot="progress"]')).toHaveLength(3);
  expect(text("octavo-model-budgets")).toContain("Limits by model");
  expect(text("octavo-model-budgets")).toContain(
    "Models not listed here have no limit of their own.",
  );
});

const budgetWindows = [
  { resetPeriod: "7d", limit: 20, spent: 12, remaining: 8 },
  {
    resetPeriod: "5h",
    limit: 5,
    spent: 2,
    remaining: 3,
    resetAt: "2027-01-01T12:00:00.000Z",
  },
];

it("lists windows side by side without a summary above", async () => {
  getOctavoUsage.mockResolvedValue({
    status: "ready",
    usage: { spent: 30, limit: null, budgetWindows, modelBudgets },
  });
  const wrapper = mountSettings(true);
  await flushPromises();
  const text = (id: string) => wrapper.get(`[data-testid="${id}"]`).text();
  for (const id of ["used", "remaining", "reset", "total-budget"])
    expect(wrapper.find(`[data-testid="octavo-${id}"]`).exists()).toBe(false);
  const rows = wrapper.findAll('[data-testid="octavo-budget-windows"] li');
  expect(rows.map((row) => row.get("span").text())).toEqual([
    "7 days",
    "5 hours",
  ]);
  expect(text("octavo-budget-windows")).toContain(
    "Each window is counted separately.",
  );
  expect(wrapper.find('[data-testid="octavo-model-budgets"]').exists()).toBe(
    true,
  );
});

it("lists the total with the windows and says when one is used up", async () => {
  getOctavoUsage.mockResolvedValue({
    status: "ready",
    usage: {
      spent: 30,
      limit: 50,
      budgetWindows: [{ resetPeriod: "5h", limit: 5, spent: 5, remaining: 0 }],
    },
  });
  const wrapper = mountSettings(true);
  await flushPromises();
  const total = wrapper.get('[data-testid="octavo-total-budget"]');
  expect(total.text()).toMatch(
    /Whole key.*\$20\.00 left.*\$30\.00 \/ \$50\.00/s,
  );
  expect(total.find(".text-destructive").exists()).toBe(false);
  expect(wrapper.text()).toContain("This key has used up its limit.");
  expect(
    wrapper
      .get('[data-testid="octavo-budget-windows"]')
      .find(".text-destructive")
      .exists(),
  ).toBe(true);
});

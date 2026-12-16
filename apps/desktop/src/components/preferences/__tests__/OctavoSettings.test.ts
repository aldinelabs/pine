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

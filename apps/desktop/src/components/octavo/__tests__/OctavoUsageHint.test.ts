import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { OctavoPlanUsage } from "@/shared/aldineAccount";
import { BUILT_IN_OCTAVO_CONTENT } from "@/shared/octavoContent";
import { OCTAVO_USAGE_HINT_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import OctavoUsageHint from "../OctavoUsageHint.vue";

const HINT = '[data-slot="octavo-usage-hint"]';
const usage = vi.fn();
const at = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString();
const [startsAt, resetsAt] = [at(-2), at(5.5)];

function use(usedPercent: number, change: Partial<OctavoPlanUsage> = {}) {
  usage.mockResolvedValue({
    status: "ready",
    usage: {
      plan: "plus",
      windows: [{ id: "week", usedPercent, startsAt, resetsAt }],
      subscription: null,
      ...change,
    },
  });
}

async function mountHint(
  props: { active: boolean; isRunning: boolean; testModelId?: string } = {
    active: true,
    isRunning: false,
  },
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(OctavoUsageHint, {
    props,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  localStorage.removeItem(OCTAVO_USAGE_HINT_PREFERENCE_KEY);
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      aldineAccount: {
        status: () => Promise.resolve({ state: "signed-in" }),
        usage,
        onChanged: () => () => undefined,
      },
    },
  });
});
afterEach(() => {
  localStorage.removeItem(OCTAVO_USAGE_HINT_PREFERENCE_KEY);
  Reflect.deleteProperty(window, "pine");
});

it.each([
  ["free", ["plus", "credits"]],
  ["plus", ["pro", "credits"]],
  ["pro", ["credits"]],
] as const)("offers on %s: %s", async (plan, offers) => {
  use(70, { plan });
  const wrapper = await mountHint();
  expect(wrapper.get(HINT).text()).toContain("70%");
  for (const offer of ["plus", "pro", "credits"] as const) {
    const button = wrapper.find(`[data-testid="octavo-usage-hint-${offer}"]`);
    expect(button.exists()).toBe((offers as readonly string[]).includes(offer));
    if (!button.exists()) continue;
    await button.trigger("click");
    expect(useOctavoOfferStore().shown).toBe(offer);
  }
  wrapper.unmount();
});

it("goes by the plans and limits that Octavo sets", async () => {
  use(35, { plan: "pro" });
  const { plans, usageHints } = BUILT_IN_OCTAVO_CONTENT;
  Object.assign(window.pine.aldineAccount!, {
    content: () =>
      Promise.resolve({
        plans: [...plans, { id: "max", name: "Max", paid: true }],
        usageHints: { ...usageHints, lowPercent: 35 },
      }),
  });
  const wrapper = await mountHint();
  expect(wrapper.get(HINT).text()).toContain("Only 65%");
  const upgrade = wrapper.get('[data-testid="octavo-usage-hint-max"]');
  expect(upgrade.text()).toBe("Upgrade to Max");
  wrapper.unmount();
});

it("speaks of a test model's own limit, and sells nothing for it", async () => {
  const testModel = (usedPercent: number) => ({
    testModels: [
      {
        id: "next",
        kind: "chat" as const,
        name: "Next",
        usedPercent,
        startsAt,
        resetsAt,
      },
    ],
  });
  const onTestModel = (testModelId = "next") =>
    mountHint({ active: true, isRunning: false, testModelId });
  use(10, testModel(100));
  const usedUp = await onTestModel();
  expect(usedUp.get(HINT).text()).toContain("Next's weekly limit is used up");
  expect(usedUp.findAll(`${HINT} button`)).toHaveLength(1);
  usedUp.unmount();

  // The plan's figures say nothing about it, nor about one that is unknown.
  use(100, testModel(10));
  for (const id of ["next", "unknown"]) {
    const wrapper = await onTestModel(id);
    expect(wrapper.find(HINT).exists()).toBe(false);
    wrapper.unmount();
  }
});

it("asks for nothing in a conversation on another service", async () => {
  use(100);
  usage.mockClear();
  const wrapper = await mountHint({ active: false, isRunning: false });
  expect(usage).not.toHaveBeenCalled();
  expect(wrapper.find(HINT).exists()).toBe(false);
  wrapper.unmount();
});

it("comes back after a dismissal only when it got worse", async () => {
  use(70);
  const first = await mountHint();
  await first.get('[data-testid="octavo-usage-hint-dismiss"]').trigger("click");
  await flushPromises();
  expect(first.find(HINT).exists()).toBe(false);
  first.unmount();

  const again = await mountHint();
  expect(again.find(HINT).exists()).toBe(false);
  again.unmount();

  use(100);
  const worse = await mountHint();
  expect(worse.get(HINT).text()).toContain("used up");
  worse.unmount();
});

import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, disposePinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Component } from "vue";
import { createAppI18n } from "@/app/i18n";
import type {
  AldineAccountApi,
  AldineAccountStatus,
  OctavoPlanUsage,
  OctavoTrial,
} from "@/shared/aldineAccount";
import { OCTAVO_TRIAL_HINT_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { useOctavoTrialStore } from "@/stores/octavoTrial";
import OctavoPlanSettings from "../OctavoPlanSettings.vue";
import OctavoTrialHint from "../OctavoTrialHint.vue";
import OctavoUsageHint from "../OctavoUsageHint.vue";

const HINT = '[data-slot="octavo-trial-hint"]';
const NOW = Date.parse("2027-01-10T12:00:00.000Z");
const hours = (count: number) =>
  new Date(NOW + count * 3_600_000).toISOString();

const available: OctavoTrial = {
  state: "available",
  plan: "plus",
  days: 7,
  startBy: hours(240),
};
const running = (left: number): OctavoTrial => ({
  state: "active",
  plan: "plus",
  startedAt: hours(left - 168),
  endsAt: hours(left),
});
function usageWith(trial?: OctavoTrial, usedPercent = 61): OctavoPlanUsage {
  const isActive = trial?.state === "active";
  return {
    plan: isActive ? "plus" : "free",
    windows: [
      {
        id: "week",
        usedPercent,
        resetsAt: isActive ? trial.endsAt : hours(100),
      },
    ],
    subscription: null,
    ...(trial ? { trial } : {}),
  };
}

const usage = vi.fn<AldineAccountApi["usage"]>();
const checkout = vi.fn<AldineAccountApi["checkout"]>();
let tell: (status: AldineAccountStatus) => void;
const cleanups: (() => void)[] = [];
const use = (next: OctavoPlanUsage) =>
  usage.mockResolvedValue({ status: "ready", usage: next });

async function mountWith(
  component: Component,
  props: Record<string, unknown> = {},
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useAldineAccountStore();
  await store.connect();
  await store.loadUsage();
  const wrapper = mount(component, {
    props,
    attachTo: document.body,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  cleanups.push(() => {
    wrapper.unmount();
    disposePinia(pinia);
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date", "setInterval"] });
  vi.clearAllMocks();
  localStorage.clear();
  checkout.mockResolvedValue({ ok: true });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      aldineAccount: {
        status: () => Promise.resolve({ state: "signed-in" }),
        usage,
        checkout,
        planDiscounts: () => Promise.resolve({}),
        onChanged: (listener: typeof tell) => {
          tell = listener;
          return () => undefined;
        },
      },
    },
  });
});
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.useRealTimers();
  localStorage.clear();
  Reflect.deleteProperty(window, "pine");
});

describe("in a conversation", () => {
  it.each([
    ["without a trial", undefined],
    ["while it is looked at", { state: "review" } as const],
    ["after it", { ...running(-1), state: "ended" }],
    ["when a subscription ended it", { ...running(50), state: "ended" }],
    ["once its time is over", running(-0.1)],
    ["when it can no longer begin", { ...available, startBy: hours(-1) }],
  ])("says nothing %s", async (_name, trial) => {
    use(usageWith(trial as OctavoTrial | undefined));
    const wrapper = await mountWith(OctavoTrialHint, { canBegin: true });
    expect(wrapper.find(HINT).exists()).toBe(false);
  });

  it("says that it begins with the first message, where it would", async () => {
    use(usageWith(available));
    const wrapper = await mountWith(OctavoTrialHint, { canBegin: true });
    expect(wrapper.get(HINT).text()).toContain("7 days of Octavo Plus");
    await wrapper.setProps({ canBegin: false });
    expect(useOctavoTrialStore().hint?.stage).toBe("available");
    await vi.waitFor(() => expect(wrapper.find(HINT).exists()).toBe(false));
  });

  it("says when it ends, as soon as a message began it", async () => {
    use(usageWith(available));
    const wrapper = await mountWith(OctavoTrialHint, { canBegin: true });
    const load = vi
      .spyOn(useModelsStore(), "load")
      .mockResolvedValue(undefined);
    use(usageWith(running(168)));
    tell({ state: "signed-in", trialStartedAt: hours(0) });
    await flushPromises();
    expect(wrapper.get(HINT).text()).toContain("has begun and ends on Jan 17");
    // The trial's plan can have other models.
    expect(load).toHaveBeenCalledOnce();
    expect(
      wrapper.find('[data-testid="octavo-trial-hint-plans"]').exists(),
    ).toBe(false);
  });

  it("reminds once within the last day, with its use and the plans", async () => {
    use(usageWith(running(25)));
    const wrapper = await mountWith(OctavoTrialHint, { canBegin: true });
    expect(wrapper.get(HINT).text()).toContain("has begun");
    await wrapper
      .get('[data-testid="octavo-trial-hint-dismiss"]')
      .trigger("click");
    expect(useOctavoTrialStore().hint).toBeUndefined();

    vi.setSystemTime(NOW + 2 * 3_600_000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(useOctavoTrialStore().hint?.stage).toBe("ending");
    expect(wrapper.get(HINT).text()).toContain("used 61% of its allowance");
    expect(wrapper.get(HINT).text()).toContain("Nothing is charged.");
    await wrapper
      .get('[data-testid="octavo-trial-hint-plans"]')
      .trigger("click");
    expect(useOctavoOfferStore().shown).toBe("plus");
    await wrapper
      .get('[data-testid="octavo-trial-hint-dismiss"]')
      .trigger("click");
    expect(localStorage.getItem(OCTAVO_TRIAL_HINT_PREFERENCE_KEY)).toBe(
      `ending ${hours(25)}`,
    );

    // Neither later nor in a new window.
    vi.setSystemTime(NOW + 30 * 3_600_000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(useOctavoTrialStore().hint).toBeUndefined();
    vi.setSystemTime(NOW + 3 * 3_600_000);
    const again = await mountWith(OctavoTrialHint, { canBegin: true });
    expect(again.find(HINT).exists()).toBe(false);
  });

  it("offers the trial's own plan when its allowance runs out", async () => {
    use(usageWith(running(100), 100));
    const wrapper = await mountWith(OctavoUsageHint, {
      active: true,
      isRunning: false,
    });
    // It does not come back, unlike a week's.
    expect(wrapper.text()).toContain("Ends with the trial on Jan 1");
    expect(wrapper.text()).not.toContain("Resets");
    const plan = wrapper.get('[data-testid="octavo-usage-hint-plus"]');
    expect(plan.text()).toBe("Subscribe");
    expect(wrapper.find('[data-testid="octavo-usage-hint-pro"]').exists()).toBe(
      false,
    );
  });
});

describe("in the plan's settings", () => {
  const line = '[data-testid="aldine-account-renewal"]';
  const inDialog = (selector: string) =>
    document.body.querySelector<HTMLElement>(selector);

  it.each([
    [available, "7 days of Plus"],
    [running(100), "Your plan is Free after that, and nothing is charged."],
    [{ state: "review" } as const, "nothing you need to do"],
  ])("says where the trial stands: %j", async (trial, text) => {
    use(usageWith(trial));
    const wrapper = await mountWith(OctavoPlanSettings);
    expect(wrapper.get(line).text()).toContain(text);
  });

  it("says nothing of a trial that is over, or that there is none", async () => {
    for (const trial of [
      undefined,
      { ...running(50), state: "ended" } as OctavoTrial,
    ]) {
      use(usageWith(trial));
      const wrapper = await mountWith(OctavoPlanSettings);
      expect(wrapper.find(line).exists()).toBe(false);
      await wrapper
        .get('[data-testid="octavo-plan-plus-action"]')
        .trigger("click");
      expect(inDialog('[data-testid="octavo-trial-notice"]')).toBeNull();
      expect(checkout).toHaveBeenLastCalledWith("plus");
    }
    expect(checkout).toHaveBeenCalledTimes(2);
  });

  it.each([
    [running(100), "the days left are not added"],
    [available, "can no longer be used"],
  ])("says what subscribing does to it first: %j", async (trial, text) => {
    use(usageWith(trial));
    const wrapper = await mountWith(OctavoPlanSettings);
    if (trial.state === "active")
      expect(wrapper.get('[data-testid="octavo-plan-plus"]').text()).toContain(
        "Trial",
      );
    await wrapper
      .get('[data-testid="octavo-plan-plus-action"]')
      .trigger("click");
    await flushPromises();
    const notice = inDialog('[data-testid="octavo-trial-notice"]');
    expect(notice?.textContent).toContain(text);
    expect(notice?.textContent).toContain("paid at once");
    expect(checkout).not.toHaveBeenCalled();
    inDialog('[data-testid="octavo-trial-notice-continue"]')?.click();
    await flushPromises();
    expect(checkout).toHaveBeenCalledExactlyOnceWith("plus");
  });
});

import { flushPromises } from "@vue/test-utils";
import {
  createPinia,
  disposePinia,
  getActivePinia,
  setActivePinia,
} from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type {
  AldineAccountApi,
  AldineAccountStatus,
  AldineAccountUsageResult,
} from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";

const READY = {
  status: "ready",
  usage: {
    plan: "free",
    windows: [{ id: "week", usedPercent: 12, resetsAt: null }],
    subscription: null,
  },
} satisfies AldineAccountUsageResult;

function useApi(state: AldineAccountStatus["state"]) {
  let listener: (status: AldineAccountStatus) => void = () => undefined;
  const api = {
    status: vi.fn().mockResolvedValue({ state }),
    usage: vi.fn<AldineAccountApi["usage"]>().mockResolvedValue(READY),
    openPage: vi.fn().mockResolvedValue({ ok: true }),
    checkout: vi.fn().mockResolvedValue({ ok: true }),
    changePlan: vi.fn().mockResolvedValue({ ok: true }),
    buyCredits: vi.fn().mockResolvedValue({ ok: true }),
    onChanged: vi.fn((next: typeof listener) => {
      listener = next;
      return () => undefined;
    }),
  };
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { aldineAccount: api },
  });
  return { api, change: (status: AldineAccountStatus) => listener(status) };
}

beforeEach(() => {
  setActivePinia(createPinia());
});
afterEach(() => {
  vi.useRealTimers();
  const pinia = getActivePinia();
  if (pinia) disposePinia(pinia);
});

it("has no account in a Pine that knows no account service", async () => {
  useApi("unavailable");
  const store = useAldineAccountStore();
  await store.connect();
  expect(store.isAvailable).toBe(false);

  setActivePinia(createPinia());
  Object.defineProperty(window, "pine", { configurable: true, value: {} });
  const older = useAldineAccountStore();
  await older.connect();
  expect(older.isAvailable).toBe(false);
});

it("loads the models again when the account comes or goes", async () => {
  const { change } = useApi("signed-out");
  const load = vi.spyOn(useModelsStore(), "load").mockResolvedValue();
  const store = useAldineAccountStore();
  await store.connect();
  change({ state: "signing-in" });
  expect(load).not.toHaveBeenCalled();
  change({ state: "signed-in", name: "Ada" });
  expect(load).toHaveBeenCalledOnce();
  await store.loadUsage();
  expect(store.usage?.windows[0]?.usedPercent).toBe(12);
  change({ state: "signed-out" });
  expect(load).toHaveBeenCalledTimes(2);
  expect(store.usage).toBeNull();
});

it("asks for usage once while it is recent and keeps it on a failure", async () => {
  const { api } = useApi("signed-in");
  const store = useAldineAccountStore();
  await store.connect();
  await Promise.all([store.loadUsage(), store.loadUsage()]);
  await store.loadUsage();
  expect(api.usage).toHaveBeenCalledOnce();
  api.usage.mockResolvedValue({ status: "failed", problem: "unreachable" });
  await store.loadUsage({ force: true });
  expect(store.usageProblem).toBe("unreachable");
  expect(store.usage?.plan).toBe("free");
});

it("drops an answer that arrives after signing out", async () => {
  const { api, change } = useApi("signed-in");
  vi.spyOn(useModelsStore(), "load").mockResolvedValue();
  let answer: (result: AldineAccountUsageResult) => void = () => undefined;
  api.usage.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const store = useAldineAccountStore();
  await store.connect();
  void store.loadUsage();
  change({ state: "signed-out" });
  answer(READY);
  await flushPromises();
  expect(store.usage).toBeNull();
  expect(store.isLoadingUsage).toBe(false);
});

const focus = async () => {
  window.dispatchEvent(new Event("focus"));
  await flushPromises();
};

it("finds the new plan after a payment, though it arrives late", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const { api } = useApi("signed-in");
  const load = vi.spyOn(useModelsStore(), "load").mockResolvedValue();
  const store = useAldineAccountStore();
  await store.connect();
  await store.loadUsage();
  await store.checkout("pro");
  // A look back at Pine before paying does not end the search.
  await focus();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(api.usage).toHaveBeenCalledTimes(5);
  expect(load).not.toHaveBeenCalled();

  await focus();
  api.usage.mockResolvedValue({
    ...READY,
    usage: { ...READY.usage, plan: "pro" },
  });
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.usage?.plan).toBe("pro");
  expect(load).toHaveBeenCalledOnce();
  const calls = api.usage.mock.calls.length;
  await vi.advanceTimersByTimeAsync(20_000);
  await focus();
  expect(api.usage).toHaveBeenCalledTimes(calls);
});

it("reads figures that grew old when Pine is used again", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const { api } = useApi("signed-in");
  const store = useAldineAccountStore();
  await store.connect();
  await focus();
  expect(api.usage).not.toHaveBeenCalled();
  await store.loadUsage();
  await focus();
  expect(api.usage).toHaveBeenCalledOnce();
  vi.setSystemTime(Date.now() + 31_000);
  await focus();
  expect(api.usage).toHaveBeenCalledTimes(2);
});

it("reads the account again on each return from its page", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const { api } = useApi("signed-in");
  const store = useAldineAccountStore();
  await store.connect();
  await store.loadUsage();
  await store.openPage("account");
  await focus();
  await focus();
  expect(api.usage).toHaveBeenCalledTimes(3);
  vi.setSystemTime(Date.now() + 61 * 60_000);
  await focus();
  await focus();
  expect(api.usage).toHaveBeenCalledTimes(4);
});

it("blocks another change until the new plan shows, but not for ever", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const { api } = useApi("signed-in");
  vi.spyOn(useModelsStore(), "load").mockResolvedValue();
  const store = useAldineAccountStore();
  await store.connect();
  await store.loadUsage();
  api.changePlan.mockResolvedValue({
    ok: false,
    problem: "plan-change-unknown",
  });
  expect(await store.changePlan("pro")).toBe("plan-change-unknown");
  expect(store.isPlanUpdating).toBe(true);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(store.isPlanUpdating).toBe(false);

  api.changePlan.mockResolvedValue({ ok: true });
  expect(await store.changePlan("pro")).toBeUndefined();
  expect(store.isPlanUpdating).toBe(true);
  api.usage.mockResolvedValue({
    ...READY,
    usage: { ...READY.usage, plan: "pro" },
  });
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.usage?.plan).toBe("pro");
  expect(store.isPlanUpdating).toBe(false);

  api.changePlan.mockResolvedValue({ ok: false, problem: "payment-failed" });
  expect(await store.changePlan("plus")).toBe("payment-failed");
  expect(store.isPlanUpdating).toBe(false);
});

it("finds bought credits, though some were used in the meantime", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const { api } = useApi("signed-in");
  vi.spyOn(useModelsStore(), "load").mockResolvedValue();
  const credits = (left: number) =>
    api.usage.mockResolvedValue({
      ...READY,
      usage: { ...READY.usage, credits: left },
    });
  const store = useAldineAccountStore();
  await store.connect();
  credits(50);
  await store.loadUsage();
  await store.buyCredits(600);
  credits(40);
  await focus();
  credits(640);
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.usage?.credits).toBe(640);
  const calls = api.usage.mock.calls.length;
  await vi.advanceTimersByTimeAsync(20_000);
  expect(api.usage).toHaveBeenCalledTimes(calls);
});

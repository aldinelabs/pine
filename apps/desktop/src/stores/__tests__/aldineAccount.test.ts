import { flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import type {
  AldineAccountApi,
  AldineAccountStatus,
  AldineAccountUsageResult,
} from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";

const READY: AldineAccountUsageResult = {
  status: "ready",
  usage: {
    plan: "free",
    windows: [{ id: "month", usedPercent: 12, resetsAt: null }],
    search: null,
    subscription: null,
  },
};

function useApi(state: AldineAccountStatus["state"]) {
  let listener: (status: AldineAccountStatus) => void = () => undefined;
  const api = {
    status: vi.fn().mockResolvedValue({ state }),
    usage: vi.fn<AldineAccountApi["usage"]>().mockResolvedValue(READY),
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

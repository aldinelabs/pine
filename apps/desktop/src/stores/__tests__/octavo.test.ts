import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import type { OctavoUsageResult } from "@/shared/octavo";
import { useOctavoStore } from "../octavo";

const ready = (
  spent: number,
  limit: number | null = 50,
): OctavoUsageResult => ({
  status: "ready",
  usage: { spent, limit },
});
const getOctavoUsage = vi.fn<() => Promise<OctavoUsageResult>>();

beforeEach(() => {
  setActivePinia(createPinia());
  getOctavoUsage.mockReset();
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { getOctavoUsage },
  });
});

it("asks again only when the figures are old or it is told to", async () => {
  getOctavoUsage.mockResolvedValue(ready(10));
  const store = useOctavoStore();
  await store.load();
  await store.load();
  expect(getOctavoUsage).toHaveBeenCalledTimes(1);
  expect(store.usedPercent).toBe(20);
  await store.load({ force: true });
  expect(getOctavoUsage).toHaveBeenCalledTimes(2);
});

it("keeps the last figures beside a failure and retries next time", async () => {
  const store = useOctavoStore();
  getOctavoUsage.mockResolvedValueOnce(ready(10));
  await store.load();
  getOctavoUsage.mockResolvedValueOnce({
    status: "failed",
    problem: "not-allowed",
  });
  await store.load({ force: true });
  expect(store.usage?.spent).toBe(10);
  expect(store.problem).toBe("not-allowed");
  expect(store.isLimitReached).toBe(false);
  getOctavoUsage.mockResolvedValueOnce(ready(11));
  await store.load();
  expect(store.usage?.spent).toBe(11);
  expect(store.problem).toBeNull();
});

it("has no share without a limit and is full at a zero limit", async () => {
  const store = useOctavoStore();
  getOctavoUsage.mockResolvedValueOnce(ready(10, null));
  await store.load();
  expect(store.usedPercent).toBeNull();
  getOctavoUsage.mockResolvedValueOnce(ready(0, 0));
  await store.load({ force: true });
  expect(store.isLimitReached).toBe(true);
});

it("ignores an answer for a key that was replaced meanwhile", async () => {
  let finish!: (result: OctavoUsageResult) => void;
  getOctavoUsage.mockReturnValueOnce(new Promise((done) => (finish = done)));
  const store = useOctavoStore();
  const old = store.load();
  store.reset();
  finish(ready(10));
  await old;
  expect(store.usage).toBeNull();
  expect(store.isLoading).toBe(false);
});

it("tells a key limited only by model from one without any limit", async () => {
  const store = useOctavoStore();
  const modelBudgets = [{ model: "a", limit: 5, spent: 5, remaining: 0 }];
  const load = async (limit: number | null, budgets?: typeof modelBudgets) => {
    getOctavoUsage.mockResolvedValueOnce({
      status: "ready",
      usage: { spent: 5, limit, modelBudgets: budgets },
    });
    await store.load({ force: true });
    return store.hasOnlyModelBudgets;
  };
  expect(store.hasOnlyModelBudgets).toBe(false);
  expect(await load(null)).toBe(false);
  expect(await load(50, modelBudgets)).toBe(false);
  expect(await load(null, modelBudgets)).toBe(true);
  // One model's limit says nothing about the key as a whole.
  expect(store.usedPercent).toBeNull();
  expect(store.isLimitReached).toBe(false);
});

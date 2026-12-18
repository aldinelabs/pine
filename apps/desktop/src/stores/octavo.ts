import { defineStore } from "pinia";
import { computed, ref } from "vue";
import {
  OCTAVO_PROVIDER_ID,
  type OctavoBudgetWindow,
  type OctavoLimit,
  type OctavoUsage,
  type OctavoUsageProblem,
} from "@/shared/octavo";
import { useModelsStore } from "@/stores/models";

/** Octavo settles spending with a delay, so asking more often tells nothing. */
const FRESH_FOR_MS = 30_000;

/** 0–100 share of a limit used; a limit of zero is used up from the start. */
export function octavoUsedPercent(spent: number, limit: number): number {
  return limit === 0 ? 100 : Math.min(100, (spent / limit) * 100);
}

function isUsedUp({ spent, limit }: OctavoLimit): boolean {
  return octavoUsedPercent(spent, limit) >= 100;
}

/**
 * The window with the least left. Of those with equally little, such as
 * several used up, the one that resets last holds the key back longest.
 */
function tightestOf(
  windows: OctavoBudgetWindow[],
): OctavoBudgetWindow | undefined {
  return [...windows].sort(
    (a, b) =>
      a.remaining - b.remaining ||
      (b.resetAt ?? "").localeCompare(a.resetAt ?? ""),
  )[0];
}

/** The connected Octavo key's usage, as Octavo last reported it. */
export const useOctavoStore = defineStore("octavo", () => {
  const modelsStore = useModelsStore();
  const usage = ref<OctavoUsage | null>(null);
  const updatedAt = ref<number | null>(null);
  const problem = ref<OctavoUsageProblem | null>(null);
  const isLoading = ref(false);
  let requestId = 0;

  const provider = computed(() =>
    modelsStore.providers.find(({ id }) => id === OCTAVO_PROVIDER_ID),
  );

  /** The limit on everything the key spends, apart from its windows. */
  const totalLimit = computed<OctavoLimit | undefined>(() => {
    const current = usage.value;
    if (!current || current.limit == null) return undefined;
    const { spent, limit, resetPeriod, resetAt } = current;
    const remaining = Math.max(0, limit - spent);
    return { spent, limit, remaining, resetPeriod, resetAt };
  });
  const tightestWindow = computed(() =>
    tightestOf(usage.value?.budgetWindows ?? []),
  );
  /** The limit that stands for the key: its total, else its tightest window. */
  const keyLimit = computed(() => totalLimit.value ?? tightestWindow.value);
  /** The used-up limit that stops the key whatever model it is used for. */
  const reachedLimit = computed(() =>
    [totalLimit.value, tightestWindow.value].find(
      (limit) => limit && isUsedUp(limit),
    ),
  );
  const isLimitReached = computed(() => reachedLimit.value !== undefined);
  /** The key has no limit of its own, but some of its models do. */
  const hasOnlyModelBudgets = computed(
    () => !keyLimit.value && (usage.value?.modelBudgets?.length ?? 0) > 0,
  );

  /**
   * Reads the usage unless it is recent. A failure keeps the last figures and
   * sets `problem` beside them.
   */
  async function load({ force = false } = {}): Promise<void> {
    const isFresh =
      updatedAt.value != null && Date.now() - updatedAt.value < FRESH_FOR_MS;
    if (!force && (isLoading.value || (isFresh && !problem.value))) return;
    const request = ++requestId;
    isLoading.value = true;
    try {
      const result = await window.pine.getOctavoUsage();
      if (request !== requestId) return;
      if (result.status === "failed") {
        problem.value = result.problem;
        return;
      }
      if (result.status === "not-connected") {
        // Only seen where Octavo is set up but points at another server.
        usage.value = null;
        updatedAt.value = null;
        problem.value = "unavailable";
        return;
      }
      usage.value = result.usage;
      updatedAt.value = Date.now();
      problem.value = null;
    } catch {
      if (request === requestId) problem.value = "unavailable";
    } finally {
      if (request === requestId) isLoading.value = false;
    }
  }

  /** Forgets the figures of a key that was replaced or removed. */
  function reset(): void {
    requestId += 1;
    usage.value = null;
    updatedAt.value = null;
    problem.value = null;
    isLoading.value = false;
  }

  return {
    provider,
    usage,
    updatedAt,
    problem,
    isLoading,
    totalLimit,
    tightestWindow,
    keyLimit,
    reachedLimit,
    isLimitReached,
    hasOnlyModelBudgets,
    load,
    reset,
  };
});

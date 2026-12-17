import { defineStore } from "pinia";
import { computed, ref } from "vue";
import {
  OCTAVO_PROVIDER_ID,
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

  /** 0–100 share of the limit used; null without a limit. */
  const usedPercent = computed(() => {
    const current = usage.value;
    if (!current || current.limit == null) return null;
    return octavoUsedPercent(current.spent, current.limit);
  });
  const isLimitReached = computed(
    () => usedPercent.value != null && usedPercent.value >= 100,
  );
  /** The key has no limit of its own, but some of its models do. */
  const hasOnlyModelBudgets = computed(
    () =>
      usage.value?.limit === null &&
      (usage.value.modelBudgets?.length ?? 0) > 0,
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
    usedPercent,
    isLimitReached,
    hasOnlyModelBudgets,
    load,
    reset,
  };
});

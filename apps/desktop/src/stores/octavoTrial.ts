import { useIntervalFn } from "@vueuse/core";
import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, onScopeDispose, ref, watch } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import { OCTAVO_TRIAL_HINT_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/** How long before its end a trial is mentioned once more. */
const ENDING_MS = 24 * 60 * 60_000;
const TICK_MS = 60_000;

export type OctavoTrialHint =
  /** It begins with the first message, until `at`. */
  | { stage: "available"; plan: string; days: number; at: string }
  /** It runs until `at`; `ending` is its last day. */
  | {
      stage: "started" | "ending";
      plan: string;
      usedPercent: number;
      at: string;
    };

function readDismissed(): string | null {
  try {
    return preferenceStorage.getItem(OCTAVO_TRIAL_HINT_PREFERENCE_KEY);
  } catch {
    return null;
  }
}

const keyOf = ({ stage, at }: OctavoTrialHint) => `${stage} ${at}`;

/**
 * What a conversation says about the trial of somebody who was invited. Each
 * stage is told until it is closed, and nothing is told once it is over.
 */
export const useOctavoTrialStore = defineStore("octavoTrial", () => {
  const account = useAldineAccountStore();
  const now = ref(Date.now());
  const tick = () => {
    now.value = Date.now();
  };
  const clock = useIntervalFn(tick, TICK_MS, { immediate: false });
  // For everybody without a trial, no timer runs.
  watch(
    () => ["available", "active"].includes(account.usage?.trial?.state ?? ""),
    (isTold) => {
      if (!isTold) return clock.pause();
      tick();
      clock.resume();
    },
    { immediate: true, flush: "sync" },
  );
  const dismissed = ref(readDismissed());
  // Closed in one window, it goes in all of them.
  onScopeDispose(
    subscribePreference(OCTAVO_TRIAL_HINT_PREFERENCE_KEY, (key) => {
      dismissed.value = key;
    }),
  );

  const current = computed<OctavoTrialHint | undefined>(() => {
    const { usage } = account;
    const trial = usage?.trial;
    if (trial?.state === "available") {
      const { plan, days, startBy: at } = trial;
      return Date.parse(at) > now.value
        ? { stage: "available", plan, days, at }
        : undefined;
    }
    if (!usage || trial?.state !== "active") return undefined;
    const { plan, endsAt: at } = trial;
    const left = Date.parse(at) - now.value;
    if (left <= 0) return undefined;
    return {
      stage: left > ENDING_MS ? "started" : "ending",
      plan,
      usedPercent: Math.max(...usage.windows.map((week) => week.usedPercent)),
      at,
    };
  });
  const hint = computed(() =>
    current.value && keyOf(current.value) !== dismissed.value
      ? current.value
      : undefined,
  );

  function dismiss(): void {
    if (!current.value) return;
    const key = keyOf(current.value);
    dismissed.value = key;
    try {
      preferenceStorage.setItem(OCTAVO_TRIAL_HINT_PREFERENCE_KEY, key);
    } catch {
      // Closed for this window when storage is unavailable.
    }
  }

  return { hint, dismiss };
});

if (import.meta.hot)
  import.meta.hot.accept(acceptHMRUpdate(useOctavoTrialStore, import.meta.hot));

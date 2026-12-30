import { useIntervalFn } from "@vueuse/core";
import { acceptHMRUpdate, defineStore } from "pinia";
import { onScopeDispose, ref, watch } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import { isOctavoProvider } from "@/shared/octavo";
import {
  mergeOctavoLineup,
  octavoChanges,
  octavoLineup,
  parseOctavoLineup,
  type OctavoChange,
  type OctavoLineup,
} from "@/shared/octavoLineup";
import { OCTAVO_LINEUP_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";

/** Pine can stay open for days. */
const CHECK_EVERY_MS = 60 * 60_000;

function readSeen(): string | null {
  try {
    return preferenceStorage.getItem(OCTAVO_LINEUP_PREFERENCE_KEY);
  } catch {
    return null;
  }
}

/**
 * What changed in Octavo's models and in the defaults that follow Aldine since
 * the person last saw them. The first line-up is only remembered. Closing the
 * dialog in one window closes it in all.
 */
export const useOctavoLineupStore = defineStore("octavoLineup", () => {
  const account = useAldineAccountStore();
  const models = useModelsStore();
  const sync = useAccountSyncStore();
  const changes = ref<OctavoChange[]>([]);
  let shown: OctavoLineup | undefined;
  const isConnected = ref(false);
  let checking: Promise<void> | undefined;

  onScopeDispose(
    // Another window saves only what it has shown, or what did not change.
    subscribePreference(OCTAVO_LINEUP_PREFERENCE_KEY, () => {
      changes.value = [];
    }),
  );

  function remember(lineup: OctavoLineup): void {
    const saved = JSON.stringify(lineup);
    if (saved === readSeen()) return;
    try {
      preferenceStorage.setItem(OCTAVO_LINEUP_PREFERENCE_KEY, saved);
    } catch {
      // Closed for this window when storage is unavailable.
    }
  }

  /** Compares only lists that were just read: older ones would look new. */
  async function compare(): Promise<void> {
    await models.loadWithOctavo();
    // An older Pine behind a newer page does not tell the settings.
    const settings = await window.pine?.agentDefaults
      ?.followed?.()
      .catch(() => undefined);
    if (!account.isSignedIn) return;
    const seen = parseOctavoLineup(readSeen());
    const now = octavoLineup(models.catalog, settings ?? seen?.settings);
    if (!now.work.chat) return;
    // Screening waits for a model of Octavo's, and its list may be missing.
    if (now.settings.approvalStrategy === "decisions" && !now.work.decisions) {
      const before = seen?.settings.approvalStrategy;
      now.settings = Object.fromEntries(
        Object.entries(now.settings).flatMap(([id, value]) =>
          id !== "approvalStrategy"
            ? [[id, value]]
            : before === undefined
              ? []
              : [[id, before]],
        ),
      );
    }
    const next = seen ? mergeOctavoLineup(seen, now) : now;
    const found = seen ? octavoChanges(seen, now) : [];
    if (found.length === 0) remember(next);
    shown = next;
    changes.value = found;
  }

  function check(): Promise<void> {
    if (!isConnected.value || !account.isSignedIn) return Promise.resolve();
    checking ??= compare()
      .catch(() => undefined)
      .finally(() => {
        checking = undefined;
      });
    return checking;
  }

  watch(
    // The models can come a moment after the sign-in.
    () =>
      [
        isConnected.value && account.isSignedIn,
        models.models.some(({ providerId }) => isOctavoProvider(providerId)),
      ] as const,
    ([isFollowing]) => {
      if (isFollowing) void check();
      else changes.value = [];
    },
  );
  watch(
    // Grows for new defaults, too.
    () => sync.appliedRevision,
    () => void check(),
  );
  const { resume } = useIntervalFn(() => void check(), CHECK_EVERY_MS, {
    immediate: false,
  });

  function connect(): void {
    if (isConnected.value) return;
    isConnected.value = true;
    void account.connect();
    void sync.connect();
    resume();
  }

  function dismiss(): void {
    if (changes.value.length > 0 && shown) remember(shown);
    changes.value = [];
  }

  return { changes, check, connect, dismiss };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useOctavoLineupStore, import.meta.hot),
  );

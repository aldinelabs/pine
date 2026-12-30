import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import type { AgentDefaultOffer } from "@/shared/agentDefaults";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useModelsStore } from "@/stores/models";

/**
 * New defaults from Aldine for settings the person had changed. Settings at
 * their default follow without a question. Every window asks, and the first
 * answer counts, also one on another device of the account.
 */
export const useAgentDefaultsStore = defineStore("agentDefaults", () => {
  const sync = useAccountSyncStore();
  const models = useModelsStore();
  const known = ref<AgentDefaultOffer[]>([]);
  const isAnswering = ref(false);
  let reading = 0;

  /** Screening by default needs a model of Octavo's, or nothing changes. */
  const canScreen = computed(() =>
    models.decisionsModels.some(
      ({ providerId, isTest }) =>
        providerId === OCTAVO_ACCOUNT_PROVIDER_ID && !isTest,
    ),
  );
  const offers = computed(() =>
    known.value.filter(
      ({ id, offered }) =>
        id !== "approvalStrategy" || offered !== "decisions" || canScreen.value,
    ),
  );

  async function read(): Promise<void> {
    // An older Pine behind a newer page has none.
    const api = window.pine?.agentDefaults;
    if (!api) return;
    const turn = ++reading;
    const next = await api.offers().catch(() => undefined);
    if (next && turn === reading) known.value = next;
  }

  // Grows for new defaults and for settings from another window or device.
  watch(() => sync.appliedRevision, read);

  function connect(): void {
    void sync.connect();
    void read();
  }

  async function answer(use: boolean): Promise<void> {
    const api = window.pine?.agentDefaults;
    if (!api || isAnswering.value) return;
    isAnswering.value = true;
    try {
      const open = await api.answer({
        use,
        offers: offers.value.map(({ id, offered }) => ({ id, offered })),
      });
      reading += 1;
      known.value = open;
    } finally {
      isAnswering.value = false;
    }
  }

  return { answer, connect, isAnswering, offers };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useAgentDefaultsStore, import.meta.hot),
  );

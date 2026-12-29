import { defineStore } from "pinia";
import { computed, onScopeDispose, ref } from "vue";
import { accountFlagValues } from "@/shared/accountFlags";

/**
 * What Aldine Account switched on for the signed-in account, as the main
 * process says. Without its word everything is off.
 */
export const useAccountFlagsStore = defineStore("accountFlags", () => {
  const flags = ref(accountFlagValues());
  /** Cloud projects, moving conversations, other devices and Pine Cloud. */
  const hasCloud = computed(() => flags.value.cloud);
  let stopListening: (() => void) | undefined;
  let connecting: Promise<void> | undefined;

  /** Reads them once, then follows them. */
  function connect(): Promise<void> {
    connecting ??= read();
    return connecting;
  }

  async function read(): Promise<void> {
    // An older Pine behind a newer page has none.
    const api = window.pine?.accountFlags;
    if (!api) return;
    let isNewer = false;
    stopListening = api.onChanged((next) => {
      isNewer = true;
      flags.value = next;
    });
    const first = await api.get().catch(() => undefined);
    if (!isNewer && first) flags.value = first;
  }

  onScopeDispose(() => stopListening?.());

  return { connect, flags, hasCloud };
});

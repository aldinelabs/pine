import { acceptHMRUpdate, defineStore } from "pinia";
import { usePreferenceFlag } from "@/lib/preferenceFlag";
import { preferenceStorage } from "@/lib/preferenceStorage";
import { CACHE_LOSS_CONFIRMATION_OFF_PREFERENCE_KEY } from "@/shared/preferenceStorage";

/**
 * Whether switching a long conversation's model asks first, or tells after a
 * pick on the wheel: always, until "Don't show again".
 */
export const useCacheLossConfirmationStore = defineStore(
  "cache-loss-confirmation",
  () => {
    const isOff = usePreferenceFlag(CACHE_LOSS_CONFIRMATION_OFF_PREFERENCE_KEY);

    function turnOff(): void {
      isOff.value = true;
      try {
        preferenceStorage.setItem(
          CACHE_LOSS_CONFIRMATION_OFF_PREFERENCE_KEY,
          "true",
        );
      } catch {
        // Holds for this window.
      }
    }

    return { isOff, turnOff };
  },
);

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useCacheLossConfirmationStore, import.meta.hot),
  );

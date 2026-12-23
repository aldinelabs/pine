import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import { OCTAVO_KEY_NOTICE_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";

function wasSeenBefore(): boolean {
  try {
    return preferenceStorage.getItem(OCTAVO_KEY_NOTICE_PREFERENCE_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Tells someone who used Octavo with a key, once, to move to an Aldine
 * Account. Whoever is signed in has already moved and is not told later on
 * either. Closing it in one window closes it in every other.
 */
export const useOctavoKeyNoticeStore = defineStore("octavo-key-notice", () => {
  const modelsStore = useModelsStore();
  const accountStore = useAldineAccountStore();
  const wasSeen = ref(wasSeenBefore());
  subscribePreference(OCTAVO_KEY_NOTICE_PREFERENCE_KEY, (value) => {
    wasSeen.value = value !== null;
  });
  const isOpen = computed(
    () =>
      !wasSeen.value &&
      modelsStore.hasRetiredOctavoKey &&
      accountStore.status?.state === "signed-out",
  );

  function dismiss(): void {
    wasSeen.value = true;
    try {
      preferenceStorage.setItem(OCTAVO_KEY_NOTICE_PREFERENCE_KEY, "seen");
    } catch {
      // Holds for this window.
    }
  }

  watch(
    () =>
      !wasSeen.value &&
      modelsStore.hasRetiredOctavoKey &&
      accountStore.isSignedIn,
    (hasMoved) => {
      if (hasMoved) dismiss();
    },
    { immediate: true },
  );

  return { isOpen, dismiss };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useOctavoKeyNoticeStore, import.meta.hot),
  );

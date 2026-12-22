import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import {
  YOLO_CONFIRMATION_OFF_PREFERENCE_KEY,
  YOLO_CONFIRMATION_SHOWN_PREFERENCE_KEY,
} from "@/shared/preferenceStorage";

/** A flag every window shares, off when storage is unavailable. */
function useFlag(key: string, read = true) {
  const flag = ref(false);
  try {
    if (read) flag.value = preferenceStorage.getItem(key) === "true";
  } catch {
    // Asks again.
  }
  subscribePreference(key, (value) => {
    flag.value = value === "true";
  });
  return flag;
}

/**
 * Whether switching to YOLO asks first: once until Pine quits, whatever the
 * answer was, and never again after "Don't show again".
 */
export const useYoloConfirmationStore = defineStore("yolo-confirmation", () => {
  // A browser client has no launch of its own: there it lasts until the page
  // is loaded again.
  const hasLaunch = Boolean(window.pine?.preferences);
  const isOff = useFlag(YOLO_CONFIRMATION_OFF_PREFERENCE_KEY);
  const wasShown = useFlag(YOLO_CONFIRMATION_SHOWN_PREFERENCE_KEY, hasLaunch);
  const isNeeded = computed(() => !isOff.value && !wasShown.value);

  function markShown(): void {
    wasShown.value = true;
    if (hasLaunch)
      preferenceStorage.setItem(YOLO_CONFIRMATION_SHOWN_PREFERENCE_KEY, "true");
  }

  function turnOff(): void {
    isOff.value = true;
    try {
      preferenceStorage.setItem(YOLO_CONFIRMATION_OFF_PREFERENCE_KEY, "true");
    } catch {
      // Holds for this window.
    }
  }

  return { isNeeded, markShown, turnOff };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useYoloConfirmationStore, import.meta.hot),
  );

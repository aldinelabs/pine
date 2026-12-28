import { ref } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";

/** A flag every window shares, off when storage is unavailable. */
export function usePreferenceFlag(key: string, read = true) {
  const flag = ref(false);
  try {
    if (read) flag.value = preferenceStorage.getItem(key) === "true";
  } catch {
    // Off, so what it silences goes on.
  }
  subscribePreference(key, (value) => {
    flag.value = value === "true";
  });
  return flag;
}

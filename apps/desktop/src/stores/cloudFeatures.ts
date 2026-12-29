import { defineStore } from "pinia";
import { onScopeDispose, ref } from "vue";

/**
 * Whether Pine shows its cloud features: settings sync, cloud projects, the
 * account's other devices and Pine Cloud. The main process has it from Aldine
 * Account; without its word there are none.
 */
export const useCloudFeaturesStore = defineStore("cloudFeatures", () => {
  const isOn = ref(false);
  let stopListening: (() => void) | undefined;
  let connecting: Promise<void> | undefined;

  /** Reads it once, then follows it. */
  function connect(): Promise<void> {
    connecting ??= read();
    return connecting;
  }

  async function read(): Promise<void> {
    // An older Pine behind a newer page has none.
    const api = window.pine?.cloudFeatures;
    if (!api) return;
    let isNewer = false;
    stopListening = api.onChanged((next) => {
      isNewer = true;
      isOn.value = next;
    });
    const first = await api.isOn().catch(() => false);
    if (!isNewer) isOn.value = first;
  }

  onScopeDispose(() => stopListening?.());

  return { connect, isOn };
});

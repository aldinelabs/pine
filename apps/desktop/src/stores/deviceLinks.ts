import { defineStore } from "pinia";
import { computed, onScopeDispose, ref } from "vue";
import type {
  AccountDevicesResult,
  DeviceLinkRequest,
  OpenAccountDeviceRequest,
} from "@/shared/deviceLinks";

/**
 * The account's other devices, and those that ask to use this Pine. A browser
 * knows only the latter.
 */
export const useDeviceLinksStore = defineStore("deviceLinks", () => {
  const requests = ref<DeviceLinkRequest[]>([]);
  const result = ref<AccountDevicesResult>();
  /** The oldest first; the others follow once it is answered. */
  const request = computed(() => requests.value.at(0));
  let stopListening: (() => void) | undefined;
  let latestLoad = 0;

  /** Follows the requests; an older Pine behind a newer page has none. */
  async function connect(): Promise<void> {
    const api = window.pine?.deviceLinks;
    if (!api) return;
    stopListening ??= api.onRequestsChanged((next) => (requests.value = next));
    try {
      requests.value = await api.requests();
    } catch {
      requests.value = [];
    }
  }

  async function answer(id: string, allow: boolean): Promise<void> {
    await window.pine.deviceLinks!.answer({ id, allow });
    requests.value = requests.value.filter((entry) => entry.id !== id);
  }

  /** Keeps the list it has when a later reading fails. */
  async function load(): Promise<void> {
    const load = (latestLoad += 1);
    let next: AccountDevicesResult;
    try {
      next = await window.pine.deviceLinks!.devices();
    } catch {
      next = { status: "failed" };
    }
    if (load !== latestLoad) return;
    if (next.status !== "failed" || result.value?.status !== "ready")
      result.value = next;
  }

  function reset(): void {
    latestLoad += 1;
    result.value = undefined;
  }

  async function remove(id: string): Promise<void> {
    const load = (latestLoad += 1);
    const next = await window.pine.deviceLinks!.remove(id);
    if (load === latestLoad) result.value = next;
  }

  const open = (device: OpenAccountDeviceRequest): Promise<void> =>
    window.pine.deviceLinks!.open(device);

  onScopeDispose(() => stopListening?.());

  return {
    request,
    result,
    connect,
    answer,
    load,
    reset,
    remove,
    open,
  };
});

import { useEventListener } from "@vueuse/core";
import { defineStore } from "pinia";
import { shallowReactive, shallowRef } from "vue";
import type { DeviceConversations } from "@/shared/deviceConversations";
import type { DeviceFrameState } from "@/shared/deviceFrame";

/**
 * The conversations on the account's other devices, and what the frames that
 * show some of them in this window's tabs say. Empty in a browser.
 */
export const useDeviceConversationsStore = defineStore(
  "device-conversations",
  () => {
    const devices = shallowRef<DeviceConversations[]>([]);
    /** By tab. */
    const frames = shallowReactive(new Map<string, DeviceFrameState>());
    let isListening = false;

    async function refresh(): Promise<void> {
      try {
        const next = await window.pine?.deviceConversations?.list();
        if (next) devices.value = next;
      } catch {
        // What was listed stays until the next change.
      }
    }

    /** Follows the devices for as long as the window is open. */
    function connect(): void {
      const api = window.pine?.deviceConversations;
      if (!api || isListening) return;
      isListening = true;
      api.onChanged((next) => (devices.value = next));
      // Devices that were away may be back.
      useEventListener(window, "focus", () => void refresh());
      void refresh();
    }

    const deviceById = (id: string): DeviceConversations | undefined =>
      devices.value.find(({ deviceId }) => deviceId === id);

    /** A tab shows the device, which stays connected until `release`. */
    async function hold(deviceId: string, holder: string): Promise<void> {
      connect();
      const device = await window.pine.deviceConversations!.hold({
        deviceId,
        holder,
      });
      devices.value = deviceById(deviceId)
        ? devices.value.map((known) =>
            known.deviceId === deviceId ? device : known,
          )
        : [...devices.value, device];
    }

    const release = (holder: string): void =>
      void window.pine.deviceConversations
        ?.release(holder)
        .catch(() => undefined);

    const retry = (deviceId: string): void =>
      void window.pine.deviceConversations
        ?.retry(deviceId)
        .catch(() => undefined);

    return { connect, deviceById, devices, frames, hold, release, retry };
  },
);

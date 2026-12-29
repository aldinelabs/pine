import { useEventListener } from "@vueuse/core";
import { defineStore } from "pinia";
import { computed, shallowReactive, shallowRef } from "vue";
import type { SyncResult } from "@/shared/accountSyncApi";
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

    /** Undefined unless the account may use it. */
    const cloud = computed(() =>
      devices.value.find(({ kind }) => kind === "cloud"),
    );

    /** By conversation, on devices that can be reached now. */
    const statuses = computed(
      () =>
        new Map(
          devices.value
            .filter(({ connection }) => connection.state === "connected")
            .flatMap(({ conversations }) =>
              conversations.map(
                ({ sessionId, status }) => [sessionId, status] as const,
              ),
            ),
        ),
    );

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

    /** The person does something in a tab that shows the device. */
    const use = (deviceId: string): void =>
      void window.pine.deviceConversations
        ?.use(deviceId)
        .catch(() => undefined);

    const unlockCloud = async (): Promise<SyncResult> =>
      (await window.pine.deviceConversations
        ?.unlockCloud()
        .catch(() => undefined)) ?? { ok: false, problem: "failed" };

    return {
      cloud,
      connect,
      deviceById,
      devices,
      frames,
      hold,
      release,
      retry,
      statuses,
      unlockCloud,
      use,
    };
  },
);

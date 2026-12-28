import { readonly, shallowRef } from "vue";
import {
  DEVICE_FRAME_ROUTE,
  parseHostMessage,
  toFrameEnvelope,
  type DeviceFrameMessage,
  type DeviceFrameSettings,
  type DeviceFrameTarget,
} from "@/shared/deviceFrame";

/**
 * This page shows one conversation inside a window of Pine on another device.
 * See `shared/deviceFrame.ts` for what the two tell each other.
 */
const settings = shallowRef<DeviceFrameSettings>();
const target = shallowRef<DeviceFrameTarget>();

export const frameSettings = readonly(settings);
export const frameTarget = readonly(target);

let isFrame: boolean | undefined;

function detectFrame(): boolean {
  if (
    window.parent === window ||
    !window.location.hash.startsWith(`#${DEVICE_FRAME_ROUTE}`)
  )
    return false;
  try {
    // Remote Control's page is of the same origin, and no such window.
    void window.parent.document.body;
    return false;
  } catch {
    return true;
  }
}

export function isConversationFrame(): boolean {
  isFrame ??= typeof window !== "undefined" && detectFrame();
  return isFrame;
}

export function tellWindow(message: DeviceFrameMessage): void {
  // The window's page has no origin to name. Only Pine can frame this page:
  // its server refuses to be framed, and the app drops that for its own.
  window.parent.postMessage(toFrameEnvelope(message), "*");
}

/** Asks the window what to show, and resolves once it is known how. */
export function connectConversationFrame(): Promise<DeviceFrameSettings> {
  return new Promise((resolve) => {
    window.addEventListener("message", (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const message = parseHostMessage(event.data);
      if (message?.type === "settings") {
        settings.value = message.settings;
        resolve(message.settings);
      } else if (message?.type === "show") target.value = message.target;
    });
    tellWindow({ type: "ready" });
  });
}

/** For tests: the page is asked anew whether it is a frame. */
export function resetConversationFrame(): void {
  isFrame = undefined;
  settings.value = undefined;
  target.value = undefined;
}

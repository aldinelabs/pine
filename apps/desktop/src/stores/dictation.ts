import { defineStore } from "pinia";
import { ref, shallowRef } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import {
  parseDictationInputDevice,
  type DictationInputDevice,
} from "@/shared/dictation";
import { DICTATION_INPUT_DEVICE_PREFERENCE_KEY } from "@/shared/preferenceStorage";

function readInputDevice(): DictationInputDevice | null {
  try {
    return parseDictationInputDevice(
      preferenceStorage.getItem(DICTATION_INPUT_DEVICE_PREFERENCE_KEY),
    );
  } catch {
    return null;
  }
}

/** Whether this computer can dictate, asked once per window, and with what. */
export const useDictationStore = defineStore("dictation", () => {
  const available = ref(false);
  /** The chosen microphone; null for the system's. The main process reads it. */
  const inputDevice = shallowRef(readInputDevice());
  let asked: Promise<void> | undefined;

  subscribePreference(DICTATION_INPUT_DEVICE_PREFERENCE_KEY, (value) => {
    inputDevice.value = parseDictationInputDevice(value);
  });

  function load(): Promise<void> {
    asked ??= (async () => {
      try {
        available.value = (await window.pine?.dictation?.available()) ?? false;
      } catch {
        // Send stays where the microphone would be.
      }
    })();
    return asked;
  }

  function setInputDevice(device: DictationInputDevice | null): void {
    inputDevice.value = device;
    if (device)
      preferenceStorage.setItem(
        DICTATION_INPUT_DEVICE_PREFERENCE_KEY,
        JSON.stringify({ id: device.id, name: device.name }),
      );
    else preferenceStorage.removeItem(DICTATION_INPUT_DEVICE_PREFERENCE_KEY);
  }

  return { available, inputDevice, load, setInputDevice };
});

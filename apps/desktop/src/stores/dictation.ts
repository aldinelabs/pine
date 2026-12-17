import { defineStore } from "pinia";
import { ref } from "vue";

/** Whether this computer can dictate, asked once per window. */
export const useDictationStore = defineStore("dictation", () => {
  const available = ref(false);
  let asked: Promise<void> | undefined;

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

  return { available, load };
});

import { defineStore } from "pinia";

/** The text of drafts another device sent, until their tab takes it. */
export const useDeviceOpeningStore = defineStore("device-opening", () => {
  const texts = new Map<string, string>();

  function keepText(tabId: string, text: string): void {
    texts.set(tabId, text);
  }

  function takeText(tabId: string): string | undefined {
    const text = texts.get(tabId);
    texts.delete(tabId);
    return text;
  }

  return { keepText, takeText };
});

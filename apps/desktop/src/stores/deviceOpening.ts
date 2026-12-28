import { defineStore } from "pinia";
import { ref } from "vue";

/** Drafts on their way between devices, on either side. */
export const useDeviceOpeningStore = defineStore("device-opening", () => {
  /** The text of drafts whose composer is not there, until a tab takes it. */
  const texts = new Map<string, string>();
  /** Tabs whose composer holds something not sent yet. */
  const filled = ref<ReadonlySet<string>>(new Set());

  function noteDraft(tabId: string, isEmpty: boolean): void {
    if (filled.value.has(tabId) !== isEmpty) return;
    const next = new Set(filled.value);
    if (isEmpty) next.delete(tabId);
    else next.add(tabId);
    filled.value = next;
  }

  /** The conversation this page was opened for. */
  const shownTabId = ref<string>();

  function keepText(tabId: string, text: string): void {
    texts.set(tabId, text);
  }

  const textOf = (tabId: string): string => texts.get(tabId) ?? "";

  function takeText(tabId: string): string | undefined {
    const text = texts.get(tabId);
    texts.delete(tabId);
    return text;
  }

  return { filled, shownTabId, keepText, noteDraft, takeText, textOf };
});

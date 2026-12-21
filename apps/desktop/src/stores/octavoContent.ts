import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";
import type { OctavoServedContent } from "@/shared/octavoContent";

/**
 * What Octavo wants shown about itself, by language, as far as it was read.
 * `useOctavoContent` adds Pine's own copy for the rest.
 */
export const useOctavoContentStore = defineStore("octavo-content", () => {
  const served = ref<Partial<Record<string, OctavoServedContent>>>({});
  /** The languages for which Octavo was asked and has answered or failed. */
  const settled = ref<Partial<Record<string, true>>>({});
  const asked = new Set<string>();

  /**
   * Shows the last known content at once and what Octavo answers after it.
   * Only the first call for a language does so, unless it is to `refresh`.
   */
  async function load(locale: string, { refresh = false } = {}): Promise<void> {
    if (asked.has(locale) && !refresh) return;
    asked.add(locale);
    const read = window.pine?.aldineAccount?.content;
    try {
      const last = await read?.({ locale });
      if (last) served.value[locale] ??= last;
      const latest = await read?.({ locale, refresh: true });
      if (latest) served.value[locale] = latest;
    } catch {
      // An older Pine behind a newer page does not know the content.
    } finally {
      settled.value[locale] = true;
    }
  }

  return { served, settled, load };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useOctavoContentStore, import.meta.hot),
  );

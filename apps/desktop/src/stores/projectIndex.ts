import { acceptHMRUpdate, defineStore } from "pinia";
import { shallowRef } from "vue";
import type { PineProject } from "@/shared/projects";

/**
 * Indexing a project the user just created: a dialog offers it, and a draft
 * session in the project gets the preset message to send.
 */
export const useProjectIndexStore = defineStore("project-index", () => {
  const offeredProject = shallowRef<PineProject | null>(null);
  /** The preset message, waiting for its draft tab's composer. */
  const pendingPrompt = shallowRef<{ tabId: string; text: string } | null>(
    null,
  );

  function offer(project: PineProject): void {
    offeredProject.value = project;
  }

  function dismissOffer(): void {
    offeredProject.value = null;
  }

  function deliver(tabId: string, text: string): void {
    pendingPrompt.value = { tabId, text };
  }

  /** Hands the message to that tab's view, once. */
  function take(tabId: string): string | null {
    const pending = pendingPrompt.value;
    if (pending?.tabId !== tabId) return null;
    pendingPrompt.value = null;
    return pending.text;
  }

  return { offeredProject, pendingPrompt, offer, dismissOffer, deliver, take };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useProjectIndexStore, import.meta.hot),
  );

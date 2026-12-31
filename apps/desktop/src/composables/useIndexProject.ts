import { useI18n } from "vue-i18n";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useDraftProjectOpener } from "@/composables/useDraftProjectOpener";
import { isNewSessionDraft, useContentTabsStore } from "@/stores/contentTabs";
import { useProjectIndexStore } from "@/stores/projectIndex";

/**
 * Opens a new session in the project with the preset message that indexes it
 * in the composer, not yet sent. Resolves once the message is on its way
 * there; the user has been told when the project fails to open.
 */
export function useIndexProject(): (projectId: string) => Promise<void> {
  const { t } = useI18n();
  const store = useProjectIndexStore();
  const contentTabs = useContentTabsStore();
  const tabNavigation = useContentTabNavigation();
  const openForDraft = useDraftProjectOpener();

  /**
   * An untouched new session on screen becomes the indexing one; a draft the
   * user has started on keeps its place, and a new tab opens beside it.
   */
  function draftFor(projectId: string): string {
    const active = tabNavigation.activeTab.value;
    if (isNewSessionDraft(active) && contentTabs.isDraftUntouched(active.id)) {
      contentTabs.setDraftProject(active.id, projectId);
      return active.id;
    }
    return contentTabs.createSessionTab({ projectId, reuseDraft: false }).id;
  }

  return async function indexProject(projectId: string): Promise<void> {
    if (!(await openForDraft(projectId))) return;
    const tabId = draftFor(projectId);
    tabNavigation.activate(tabId);
    store.deliver(
      tabId,
      `${t("projects.index.prompt")}\n\n${t("projects.index.extraLine")}`,
    );
  };
}

import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useAssistantStore } from "@/stores/assistant";
import { useContentTabsStore } from "@/stores/contentTabs";

/** Opens the Assistant's one tab. */
export function useAssistantEntry() {
  const { t } = useI18n();
  const assistant = useAssistantStore();
  const contentTabs = useContentTabsStore();
  const tabNavigation = useContentTabNavigation();

  /** Resolves to false when it could not be opened, which it reports. */
  async function openAssistant(): Promise<boolean> {
    try {
      const state = await assistant.load();
      tabNavigation.activate(contentTabs.openAssistant(state.session).id);
      return true;
    } catch (error) {
      handleError(error, {
        id: "assistant.open",
        title: t("errors.assistantOpen.title"),
        description: t("errors.assistantOpen.description"),
      });
      return false;
    }
  }

  return { openAssistant };
}

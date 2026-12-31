import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { useProjectStore } from "@/stores/project";
import {
  PINNED_SESSIONS_LIST_ID,
  useSessionHistoryStore,
} from "@/stores/sessionHistory";

export function useSessionPin() {
  const { t } = useI18n();
  const projectStore = useProjectStore();
  const historyStore = useSessionHistoryStore();

  async function setSessionPinned(
    projectId: string,
    sessionId: string,
    pinned: boolean,
  ): Promise<void> {
    try {
      await projectStore.setSessionPinned(projectId, sessionId, pinned);
      // Show where the session went.
      if (pinned) historyStore.setOpen(PINNED_SESSIONS_LIST_ID, true);
    } catch (error) {
      handleError(error, {
        id: "sessions.pin",
        title: t("errors.sessionPin.title"),
        description: t("errors.sessionPin.description"),
      });
    }
  }

  return { setSessionPinned };
}

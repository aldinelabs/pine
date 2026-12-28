import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import { DEVICE_OPENING_QUERY } from "@/shared/sessionMoves";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useDeviceOpeningStore } from "@/stores/deviceOpening";
import { useContentTabNavigation } from "./useContentTabNavigation";
import { useDraftProjectOpener } from "./useDraftProjectOpener";

/**
 * Shows what another device opened this window for: a conversation that moved
 * here, or a draft that is to begin here.
 */
export function useDeviceOpening() {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const tabs = useContentTabsStore();
  const openings = useDeviceOpeningStore();
  const navigation = useContentTabNavigation();
  const openProject = useDraftProjectOpener();

  return async function showDeviceOpening(): Promise<void> {
    const id = route.query[DEVICE_OPENING_QUERY];
    if (typeof id !== "string") return;
    // Given out once: a reload shows the window as it was left.
    await router.replace({
      query: { ...route.query, [DEVICE_OPENING_QUERY]: undefined },
    });
    const opening = await window.pine.sessionMoves
      ?.takeOpening(id)
      .catch(() => null);
    if (!opening) return;
    if (opening.kind === "session") {
      if (!(await openProject(opening.projectId))) return;
      const now = new Date().toISOString();
      navigation.openSession(
        {
          id: opening.sessionId,
          createdAt: now,
          updatedAt: now,
          messageCount: 0,
        },
        opening.projectId,
      );
      return;
    }
    const projectId = opening.projectId ?? TEMPORARY_WORKSPACE_PROJECT_ID;
    if (!(await openProject(projectId))) return;
    const tab = tabs.createSessionTab({ projectId, reuseDraft: false });
    openings.keepText(tab.id, opening.text);
    tabs.setAttachments(tab.id, opening.attachments);
    tabs.setDraftApprovalMode(tab.id, opening.approvalMode);
    navigation.activate(tab.id);
    if (!opening.projectId) toast.info(t("environments.draftWithoutProject"));
  };
}

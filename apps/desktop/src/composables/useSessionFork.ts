import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { withoutRelayPrefix, type PineSessionSummary } from "@/shared/sessions";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";

/** Leaves room for what marks a copy's title, within the longest title. */
const MAX_TITLE_LENGTH = 180;

/** Copies conversations and opens each copy beside its original's tab. */
export function useSessionFork() {
  const { t } = useI18n();
  const sessionStore = useSessionStore();
  const projectStore = useProjectStore();
  const contentTabs = useContentTabsStore();
  const tabNavigation = useContentTabNavigation();

  const tabOf = (sessionId: string) =>
    contentTabs.tabs.find(
      (tab) =>
        tab.kind === "session" &&
        tab.state === "bound" &&
        tab.sessionId === sessionId,
    );

  async function forkSession(session: PineSessionSummary): Promise<void> {
    const title = (
      session.name ||
      (session.preview && withoutRelayPrefix(session.preview)) ||
      t("sessions.newSession")
    )
      .replace(/\s+/gu, " ")
      .trim()
      .slice(0, MAX_TITLE_LENGTH);
    try {
      const { project, session: copy } = await sessionStore.forkSession(
        session.id,
        t("sessions.forkName", { name: title }),
      );
      projectStore.replaceProject(project);
      const original = tabOf(session.id);
      tabNavigation.openSession(copy, project.id);
      const opened = tabOf(copy.id);
      if (original && opened)
        contentTabs.moveTab(opened.id, original.id, "after");
    } catch (error) {
      handleError(error, {
        id: "sessions.fork",
        title: t("errors.sessionFork.title"),
        description: t("errors.sessionFork.description"),
      });
    }
  }

  return { forkSession };
}

import { computed, inject, ref, type InjectionKey } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { useAssistantEntry } from "@/composables/useAssistantEntry";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useSessionExport } from "@/composables/useSessionExport";
import { useSideChat } from "@/composables/useSideChat";
import type {
  ComposerHostCommand,
  ComposerHostCommandName,
} from "@/lib/composerCommands";
import type { PineSessionSummary } from "@/shared/sessions";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useHelpStore } from "@/stores/help";
import { useSessionStore } from "@/stores/session";

/** Commands that open one of the window's own dialogs. */
export type WindowCommandName =
  "automations" | "mcp" | "memory" | "search" | "settings" | "skills" | "usage";

/** Provided by the window that has the dialogs. */
export const WINDOW_COMMANDS_KEY: InjectionKey<
  Record<WindowCommandName, () => void>
> = Symbol("window-commands");

/** As long as the Rename dialog allows. */
const MAX_NAME_LENGTH = 200;

/** The slash commands of a conversation's composer that act outside it. */
export function useSessionCommands(options: {
  projectId: () => string;
  session: () => PineSessionSummary | null | undefined;
  sessionId: () => string | undefined;
  isAssistant: () => boolean;
  isRunning: () => boolean;
  abort: () => void;
}) {
  const { t } = useI18n();
  const windowCommands = inject(WINDOW_COMMANDS_KEY, null);
  const sessionStore = useSessionStore();
  const contentTabs = useContentTabsStore();
  const tabNavigation = useContentTabNavigation();
  const help = useHelpStore();
  const sideChat = useSideChat();
  const { exportSession } = useSessionExport();
  const { openAssistant } = useAssistantEntry();
  const isRenameOpen = ref(false);

  const commands = computed<ComposerHostCommand[]>(() => {
    const needsSession = options.sessionId()
      ? undefined
      : t("project.composer.commands.needsConversation");
    const isRunning = options.isRunning();
    const list: ComposerHostCommand[] = [
      {
        name: "stop",
        unavailable: isRunning
          ? undefined
          : t("project.composer.commands.notRunning"),
      },
      { name: "export", unavailable: needsSession },
      { name: "new" },
      { name: "help" },
    ];
    // The Orchestrator keeps its name, looks after its own context and has
    // no side chats.
    if (!options.isAssistant())
      list.push(
        {
          name: "compact",
          // Compacting would stop the reply.
          unavailable:
            needsSession ??
            (isRunning
              ? t("project.composer.commands.whileRunning")
              : undefined),
        },
        { name: "rename", unavailable: needsSession },
        { name: "side", unavailable: needsSession },
        { name: "orchestrator" },
      );
    if (windowCommands)
      list.push(
        ...(Object.keys(windowCommands) as WindowCommandName[]).map((name) => ({
          name,
        })),
      );
    return list;
  });

  async function compact(sessionId: string): Promise<void> {
    try {
      await sessionStore.compactContext(sessionId);
    } catch (error) {
      handleError(error, {
        id: "context-compaction-manual",
        title: t("errors.contextCompaction.title"),
        description: t("errors.contextCompaction.description"),
      });
    }
  }

  async function rename(sessionId: string, name: string): Promise<void> {
    if (!name) {
      isRenameOpen.value = Boolean(options.session());
      return;
    }
    try {
      const renamed = await sessionStore.renameSession(
        sessionId,
        name.slice(0, MAX_NAME_LENGTH),
      );
      contentTabs.updateSession(renamed);
    } catch (error) {
      handleError(error, {
        id: "sessions.command.rename",
        title: t("errors.sessionRename.title"),
        description: t("errors.sessionRename.description"),
      });
    }
  }

  function run(name: ComposerHostCommandName, argument = ""): void {
    const sessionId = options.sessionId();
    switch (name) {
      case "compact":
        if (sessionId) void compact(sessionId);
        return;
      case "rename":
        if (sessionId) void rename(sessionId, argument);
        return;
      case "export":
        if (sessionId) void exportSession(sessionId);
        return;
      case "side":
        if (sessionId)
          void (argument ? sideChat.ask(argument) : sideChat.open());
        return;
      case "stop":
        if (options.isRunning()) options.abort();
        return;
      case "new":
        void tabNavigation.openNewDraft(
          options.isAssistant() ? undefined : options.projectId(),
        );
        return;
      case "orchestrator":
        void openAssistant();
        return;
      case "help":
        help.openOverview();
        return;
      default:
        windowCommands?.[name]();
    }
  }

  return { commands, isRenameOpen, run };
}

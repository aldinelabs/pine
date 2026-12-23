import { widthMode } from "@/lib/workbenchLayout";
import { isWorkbenchPanel } from "@/shared/workbench";
import { onBeforeUnmount, onMounted } from "vue";
import type { PineSessionEvent } from "@/shared/agent";
import type { WebSessionSnapshot } from "@/shared/webControl";
import { parseFileReveal } from "@/shared/projectFiles";
import { useAttentionFlashStore } from "@/stores/attentionFlash";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useHelpStore } from "@/stores/help";
import { useWorkbenchStore } from "@/stores/workbench";
import { onSessionEvent } from "@/client/sessionEvents";
import { useContentTabNavigation } from "./useContentTabNavigation";

/**
 * Routes the agent's workbench requests to the session that made them: a
 * presented file opens in its preview card or a full content tab; `ui_workbench_*`
 * commands rearrange its cards; `ui_open_guide` opens a guide. Sessions in the background change their own
 * layout only, so the user sees it when they switch to them.
 */
export function useWorkbenchEvents(): void {
  const workbench = useWorkbenchStore();
  const contentTabs = useContentTabsStore();
  const attentionFlash = useAttentionFlashStore();
  const navigation = useContentTabNavigation();
  const help = useHelpStore();

  /** Requests already carried out here, or made before this page loaded. */
  const seen = new Set<string>();
  let hadSnapshot = false;

  function handleEvent(event: PineSessionEvent): void {
    if (event.type === "present-file" || event.type === "workbench-command")
      seen.add(event.toolCallId);
    if (event.type === "present-file") {
      // Main resolved the path already, so the renderer never sees a raw one.
      contentTabs.rememberPresentedTarget(event.toolCallId, event.target);
      const reveal = parseFileReveal(event.reveal);
      if (event.display === "fullscreen") {
        // Another window is using the session; the tab opens here as well
        // only where the user has that session open too.
        if (event.otherWindow && !contentTabs.hasSessionTab(event.sessionId))
          return;
        // The tab opens behind the user's current one and pulses until they
        // reach it; the agent never takes their focus.
        const tab = contentTabs.presentFile(
          event.target,
          event.projectId,
          event.toolCallId,
          reveal,
        );
        if (navigation.activeTab.value?.id !== tab.id)
          attentionFlash.flash(tab.id);
        return;
      }
      workbench.present(event.sessionId, {
        target: event.target,
        toolCallId: event.toolCallId,
        path: event.path,
        ...(reveal ? { reveal } : {}),
      });
      workbench.highlight(event.sessionId, "preview");
    } else if (event.type === "workbench-command") {
      workbench.apply(event.sessionId, event.command);
    } else if (event.type === "open-guide") {
      // Only over the conversation that asked: a background session's guide
      // would cover what the user is doing. Snapshots never replay it.
      if (workbench.activeKey === event.sessionId)
        help.openTopic(event.topic, event.step);
    } else if (event.type === "workbench-state-request") {
      const layout = workbench.layoutFor(event.sessionId);
      window.pine.respondWorkbenchState({
        requestId: event.requestId,
        state: {
          open: layout.open,
          visible:
            workbench.activeKey === event.sessionId && workbench.displayedOpen,
          // The agent's view leaves out the user's side chat card.
          top: isWorkbenchPanel(layout.top) ? layout.top : null,
          bottom: isWorkbenchPanel(layout.bottom) ? layout.bottom : null,
          split: layout.split,
          width: widthMode(layout, workbench.sharedWidth),
        },
      });
    }
  }

  /**
   * A browser gets a snapshot whenever it connects, with every request the
   * live sessions ever made. Carrying those out again would reopen tabs and
   * cards the user has closed, so only ones made while this page was
   * disconnected take effect. The rest keep just the file their marker opens.
   */
  function applySnapshot(snapshots: WebSessionSnapshot[]): void {
    const isFirst = !hadSnapshot;
    hadSnapshot = true;
    for (const snapshot of snapshots)
      for (const event of snapshot.events) {
        if (event.type !== "present-file" && event.type !== "workbench-command")
          continue;
        if (!isFirst && !seen.has(event.toolCallId)) {
          handleEvent(event);
          continue;
        }
        seen.add(event.toolCallId);
        if (event.type !== "present-file") continue;
        contentTabs.rememberPresentedTarget(event.toolCallId, event.target);
        contentTabs.restorePresentedTab(event.target, event.projectId);
      }
  }

  let stopListening: (() => void) | undefined;
  let stopSnapshots: (() => void) | undefined;
  onMounted(() => {
    stopListening = onSessionEvent(handleEvent);
    stopSnapshots = window.pine?.onSessionSnapshot?.(applySnapshot);
  });
  onBeforeUnmount(() => {
    stopSnapshots?.();
    stopListening?.();
    stopListening = undefined;
  });
}

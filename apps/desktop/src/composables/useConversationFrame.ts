import { useEventListener, useThrottleFn } from "@vueuse/core";
import type { Pinia } from "pinia";
import { computed, watch } from "vue";
import { isAppLocale, type createAppI18n } from "@/app/i18n";
import {
  frameSettings,
  frameTarget,
  isConversationFrame,
  tellWindow,
} from "@/lib/conversationFrame";
import {
  isWindowShortcut,
  type DeviceFrameShortcut,
  type DeviceFrameState,
  type DeviceFrameTarget,
} from "@/shared/deviceFrame";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import { useAppearanceStore } from "@/stores/appearance";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useDeviceOpeningStore } from "@/stores/deviceOpening";
import { useSessionStore } from "@/stores/session";
import { useContentTabNavigation } from "./useContentTabNavigation";
import { useDraftProjectOpener } from "./useDraftProjectOpener";

const ACTIVE_MS = 1_000;

/** Theme, language and font size follow the window around this page. */
export function followFrameSettings(
  pinia: Pinia,
  i18n: ReturnType<typeof createAppI18n>,
): void {
  const appearance = useAppearanceStore(pinia);
  watch(
    frameSettings,
    (settings) => {
      if (!settings) return;
      appearance.adopt(settings);
      if (isAppLocale(settings.locale)) {
        i18n.global.locale.value = settings.locale;
        document.documentElement.lang = settings.locale;
      }
    },
    { immediate: true },
  );
}

/**
 * Runs the page while it is a frame in a window of another device: shows the
 * conversation it is told to, tells the window how that is doing, and leaves
 * the window's own keys and all links to it.
 */
export function useConversationFrame(): { start(): void } {
  if (!isConversationFrame()) return { start: () => undefined };
  const tabs = useContentTabsStore();
  const openings = useDeviceOpeningStore();
  const sessions = useSessionStore();
  const navigation = useContentTabNavigation();
  const openProject = useDraftProjectOpener();

  async function showDraft(
    target: Extract<DeviceFrameTarget, { kind: "draft" }>,
  ): Promise<string | undefined> {
    const opening = target.opening
      ? await window.pine.sessionMoves
          ?.takeOpening(target.opening)
          .catch(() => null)
      : undefined;
    const projectId =
      opening?.projectId ?? target.projectId ?? TEMPORARY_WORKSPACE_PROJECT_ID;
    if (!(await openProject(projectId))) return undefined;
    const tab = tabs.createSessionTab({ projectId, reuseDraft: false });
    if (opening) {
      openings.keepText(tab.id, opening.text);
      tabs.setAttachments(tab.id, opening.attachments);
      tabs.setDraftApprovalMode(tab.id, opening.approvalMode);
    }
    return tab.id;
  }

  async function show(target: DeviceFrameTarget): Promise<void> {
    let tabId: string | undefined;
    if (target.kind === "draft") tabId = await showDraft(target);
    else if (await openProject(target.projectId)) {
      const now = new Date().toISOString();
      tabId = tabs.openSession(
        {
          id: target.sessionId,
          createdAt: now,
          updatedAt: now,
          messageCount: 0,
        },
        target.projectId,
      ).id;
    }
    if (!tabId) return;
    navigation.activate(tabId, true);
    openings.shownTabId = tabId;
    for (const { id } of [...tabs.tabs])
      if (id !== tabId) tabs.close(id, tabId);
  }

  const state = computed<DeviceFrameState | undefined>(() => {
    const tab = tabs.tabs.find(({ id }) => id === openings.shownTabId);
    if (tab?.kind !== "session") return undefined;
    const sessionId = tab.state === "bound" ? tab.sessionId : undefined;
    const status = !sessionId
      ? tab.state === "creating"
        ? "running"
        : "idle"
      : sessions.isSessionAwaitingApproval(sessionId)
        ? "approval"
        : sessions.isSessionAwaitingAnswer(sessionId)
          ? "answer"
          : sessions.isSessionRunning(sessionId)
            ? "running"
            : "idle";
    const title = "label" in tab ? tab.label?.slice(0, 500) : undefined;
    return {
      ...(title ? { title } : {}),
      status,
      isDraftEmpty:
        !openings.filled.has(tab.id) &&
        tabs.attachmentsFor(tab.id).length === 0 &&
        tabs.quotesFor(tab.id).length === 0,
      ...(sessionId ? { sessionId } : {}),
      projectId: tab.projectId,
    };
  });
  watch(
    () => JSON.stringify(state.value),
    () => {
      if (state.value) tellWindow({ type: "state", state: state.value });
    },
  );

  // Before anything here, such as this page's own hidden sidebar, takes it.
  useEventListener(
    window,
    "keydown",
    (event: KeyboardEvent) => {
      const { key, code, metaKey, ctrlKey, altKey, shiftKey } = event;
      const shortcut: DeviceFrameShortcut = {
        key,
        code,
        metaKey,
        ctrlKey,
        altKey,
        shiftKey,
      };
      if (!isWindowShortcut(shortcut)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      tellWindow({ type: "shortcut", shortcut });
    },
    { capture: true },
  );
  // Often enough to wake Pine Cloud at once, and not with every key. The
  // window's own keys stop above, since they are not for this conversation.
  const tellActive = useThrottleFn(
    () => tellWindow({ type: "active" }),
    ACTIVE_MS,
  );
  for (const type of ["pointerdown", "keydown", "paste", "drop"] as const)
    useEventListener(window, type, () => void tellActive(), {
      capture: true,
      passive: true,
    });

  const openLink = (event: MouseEvent) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || link.origin === window.location.origin) return;
    if (link.protocol !== "https:" && link.protocol !== "http:") return;
    event.preventDefault();
    tellWindow({ type: "open-link", url: link.href });
  };
  useEventListener(window, "click", openLink);
  useEventListener(window, "auxclick", openLink);

  return {
    start: () => {
      watch(frameTarget, (target) => target && void show(target), {
        immediate: true,
      });
    },
  };
}

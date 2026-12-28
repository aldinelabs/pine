import {
  useDocumentVisibility,
  useEventListener,
  useWindowFocus,
} from "@vueuse/core";
import { acceptHMRUpdate, defineStore } from "pinia";
import {
  computed,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from "vue";
import { frameSettings, isConversationFrame } from "@/lib/conversationFrame";
import { isRemoteShell } from "@/lib/remoteShell";
import { preferenceStorage } from "@/lib/preferenceStorage";

export const SESSION_UNREAD_STORAGE_KEY = "pine.session-unread.v1";
/** Enough for any sidebar; the oldest marks go first past it. */
export const MAX_UNREAD_SESSIONS = 200;

function readUnread(): Set<string> {
  try {
    const value: unknown = JSON.parse(
      preferenceStorage.getItem(SESSION_UNREAD_STORAGE_KEY) ?? "[]",
    );
    if (Array.isArray(value))
      return new Set(
        value.filter((id): id is string => typeof id === "string"),
      );
  } catch {
    // Unavailable or corrupt preferences start with nothing unread.
  }
  return new Set();
}

/**
 * Remote Control's page, which embeds this one, or null elsewhere. The focus
 * rests on that page until the user first taps Pine inside it, and again
 * after its own buttons, while Pine is what the user sees.
 */
function remoteShellWindow(): Window | null {
  return isRemoteShell() && !isConversationFrame() ? window.parent : null;
}

/** Whether the user can see this window's content right now. */
function isWindowAttentive(): boolean {
  if (typeof document === "undefined") return false;
  if (isConversationFrame() && !frameSettings.value?.isShown) return false;
  return (
    document.visibilityState === "visible" &&
    (document.hasFocus() ||
      !!frameSettings.value?.isFocused ||
      !!remoteShellWindow()?.document.hasFocus())
  );
}

/** Follows the focus of this window or the Remote Control page around it. */
function usePageFocus(): Readonly<Ref<boolean>> {
  const ownFocus = useWindowFocus();
  // The window around a frame says whether the frame's tab is in front.
  if (isConversationFrame())
    return computed(() => {
      const around = frameSettings.value;
      return !!around?.isShown && (ownFocus.value || around.isFocused);
    });
  const shell = remoteShellWindow();
  if (!shell) return ownFocus;
  const shellFocus = ref(shell.document.hasFocus());
  const stops = [
    useEventListener(shell, "focus", () => (shellFocus.value = true)),
    // Focus moving between the two is followed by the other's focus event.
    useEventListener([shell, window], "blur", () => (shellFocus.value = false)),
  ];
  // The page around outlives this one when the user switches computers.
  useEventListener(window, "pagehide", (event) => {
    if (!event.persisted) for (const stop of stops) stop();
  });
  return computed(() => ownFocus.value || shellFocus.value);
}

/**
 * Sessions with assistant output the user has not seen: a run that finished
 * while the session was not the one shown in a focused window. Opening or
 * returning to the session reads it. Kept in the renderer preferences so it
 * survives a restart.
 */
export const useSessionUnreadStore = defineStore("session-unread", () => {
  const unreadIds = ref<ReadonlySet<string>>(readUnread());

  function persist(): void {
    try {
      preferenceStorage.setItem(
        SESSION_UNREAD_STORAGE_KEY,
        JSON.stringify([...unreadIds.value]),
      );
    } catch {
      // Keep the in-memory marks when storage is unavailable.
    }
  }

  function isUnread(sessionId: string): boolean {
    return unreadIds.value.has(sessionId);
  }

  function markUnread(sessionId: string): void {
    if (unreadIds.value.has(sessionId)) return;
    const next = [...unreadIds.value, sessionId];
    unreadIds.value = new Set(next.slice(-MAX_UNREAD_SESSIONS));
    persist();
  }

  function markRead(sessionId: string): void {
    if (!unreadIds.value.has(sessionId)) return;
    const next = new Set(unreadIds.value);
    next.delete(sessionId);
    unreadIds.value = next;
    persist();
  }

  /**
   * A run of the session ended. It stays read only when the user is looking
   * at it: it is the session shown and the window is visible and focused.
   */
  function noteRunFinished(
    sessionId: string,
    shownSessionId: string | null,
  ): void {
    if (sessionId === shownSessionId && isWindowAttentive())
      reportRead(sessionId);
    else markUnread(sessionId);
  }

  /** Other browsers showing Pine then drop their mark of the session. */
  function reportRead(sessionId: string): void {
    void window.pine?.readSession?.(sessionId).catch(() => undefined);
  }

  /**
   * Reads the session shown whenever the user can see it: on opening it, and
   * on coming back to a window left in the background.
   */
  function trackReading(shownSessionId: MaybeRefOrGetter<string | null>) {
    const focused = usePageFocus();
    const visibility = useDocumentVisibility();
    return watch(
      [() => toValue(shownSessionId), focused, visibility],
      ([sessionId, isFocused, visible]) => {
        if (!sessionId || !isFocused || visible !== "visible") return;
        markRead(sessionId);
        reportRead(sessionId);
      },
      { immediate: true },
    );
  }

  return {
    unreadIds,
    isUnread,
    markUnread,
    markRead,
    noteRunFinished,
    trackReading,
  };
});

if (import.meta.hot)
  import.meta.hot.accept(
    acceptHMRUpdate(useSessionUnreadStore, import.meta.hot),
  );

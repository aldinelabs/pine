import { defineStore } from "pinia";
import { ref, shallowReactive, shallowRef } from "vue";
import { isWebClient } from "@/lib/clientRuntime";
import type {
  FindMovedResult,
  ProjectSessionMoves,
  SessionMovesChange,
  SessionMoveState,
} from "@/shared/sessionMoves";
import { useContentTabsStore } from "./contentTabs";
import { useProjectStore } from "./project";
import { useSessionStore } from "./session";

/** Which conversations continue, or are about to, on another device. */
export const useSessionMovesStore = defineStore("session-moves", () => {
  const projects = shallowReactive(new Map<string, ProjectSessionMoves>());
  /** The latest conversation that went on in two places at once. */
  const kept = shallowRef<SessionMovesChange["kept"]>();
  /**
   * Whether the conversations of cloud projects are on every device. Without
   * it, only what a person moved is elsewhere.
   */
  const syncsConversations = ref(false);
  const contentTabs = useContentTabsStore();
  let isListening = false;

  function apply({
    projectId,
    moves,
    arrived = [],
    updated = [],
    ...change
  }: SessionMovesChange): void {
    const before = projects.get(projectId) ?? {};
    projects.set(projectId, moves);
    syncsConversations.value = change.syncsConversations;
    if (change.kept) kept.value = change.kept;
    const back = Object.keys(before).filter((sessionId) => !moves[sessionId]);
    // With sync, one that is not listed any more may also be deleted.
    for (const sessionId of change.syncsConversations
      ? arrived
      : new Set([...arrived, ...back]))
      contentTabs.arriveFromDevice(sessionId, projectId);
    // Another device may have added to these.
    const changed = new Set([...arrived, ...updated, ...back]);
    for (const sessionId of changed) {
      void useSessionStore()
        .rejoin(projectId, sessionId)
        .catch(() => undefined);
    }
    for (const [sessionId, { phase }] of Object.entries(moves)) {
      const previous = before[sessionId]?.phase;
      if (phase === "away" && previous && previous !== "away")
        void follow(projectId, sessionId);
    }
  }

  /**
   * The tab of a conversation that moved away shows it where it is now. A
   * browser reaches no other device, and keeps what can be read here.
   */
  async function follow(
    projectId: string,
    sessionId: string,
  ): Promise<FindMovedResult> {
    const failed = { ok: false, problem: "failed" } as const;
    const tabOf = () =>
      contentTabs.tabs.find(
        (tab) =>
          tab.kind === "session" &&
          tab.state === "bound" &&
          tab.sessionId === sessionId,
      );
    if (isWebClient() || !tabOf()) return failed;
    const found = await window.pine
      .sessionMoves!.findMoved({ projectId, sessionId })
      .catch(() => failed);
    const tab = tabOf();
    if (found.ok && tab?.kind === "session" && tab.state === "bound")
      contentTabs.openOnDevice(
        found.device,
        { sessionId, projectId: found.projectId, label: tab.label },
        { inTabId: tab.id },
      );
    return found;
  }

  function listen(): void {
    if (isListening || !window.pine?.sessionMoves) return;
    isListening = true;
    window.pine.sessionMoves.onChanged(apply);
  }

  /** Reads where a project's conversations are, and follows it from then on. */
  async function load(projectId: string): Promise<void> {
    const api = window.pine?.sessionMoves;
    if (!api) return;
    listen();
    try {
      apply({ projectId, ...(await api.list(projectId)) });
    } catch {
      // The main process still refuses to continue a conversation elsewhere.
    }
  }

  /** A sub-session is where the conversation it belongs to is. */
  function stateOf(
    projectId: string,
    sessionId: string | undefined,
  ): SessionMoveState | undefined {
    const moves = projects.get(projectId);
    if (!moves || !sessionId) return undefined;
    const parent =
      useProjectStore().projectById(projectId)?.sessionParents?.[sessionId];
    return moves[sessionId] ?? (parent ? moves[parent] : undefined);
  }

  /** Listed among this device's conversations, though it goes on elsewhere. */
  function isShownHere(sessionId: string): boolean {
    if (!syncsConversations.value) return false;
    for (const [projectId, moves] of projects) {
      if (Object.keys(moves).length === 0) continue;
      if (stateOf(projectId, sessionId)?.phase === "away") return true;
    }
    return false;
  }

  return {
    follow,
    isShownHere,
    kept,
    listen,
    load,
    stateOf,
    syncsConversations,
  };
});

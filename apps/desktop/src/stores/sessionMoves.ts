import { defineStore } from "pinia";
import { shallowReactive } from "vue";
import type {
  ProjectSessionMoves,
  SessionMovesChange,
  SessionMoveState,
} from "@/shared/sessionMoves";
import { useSessionStore } from "./session";

/** Which conversations continue, or are about to, on another device. */
export const useSessionMovesStore = defineStore("session-moves", () => {
  const projects = shallowReactive(new Map<string, ProjectSessionMoves>());
  let isListening = false;

  function apply({ projectId, moves, arrived = [] }: SessionMovesChange): void {
    const before = projects.get(projectId) ?? {};
    projects.set(projectId, moves);
    // It can be continued here again, maybe with what was added elsewhere.
    const back = new Set([
      ...arrived,
      ...Object.keys(before).filter((sessionId) => !moves[sessionId]),
    ]);
    for (const sessionId of back)
      void useSessionStore()
        .rejoin(projectId, sessionId)
        .catch(() => undefined);
  }

  /** Reads where a project's conversations are, and follows it from then on. */
  async function load(projectId: string): Promise<void> {
    const api = window.pine?.sessionMoves;
    if (!api) return;
    if (!isListening) {
      isListening = true;
      api.onChanged(apply);
    }
    try {
      apply({ projectId, moves: await api.list(projectId) });
    } catch {
      // The main process still refuses to continue a conversation elsewhere.
    }
  }

  function stateOf(
    projectId: string,
    sessionId: string | undefined,
  ): SessionMoveState | undefined {
    return sessionId ? projects.get(projectId)?.[sessionId] : undefined;
  }

  return { load, stateOf };
});

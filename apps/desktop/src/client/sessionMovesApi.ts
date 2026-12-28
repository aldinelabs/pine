import {
  CANCEL_SESSION_MOVE_CHANNEL,
  LIST_ENVIRONMENTS_CHANNEL,
  LIST_SESSION_MOVES_CHANNEL,
  MOVE_SESSION_BACK_CHANNEL,
  MOVE_SESSION_CHANNEL,
  FIND_MOVED_SESSION_CHANNEL,
  SEND_DRAFT_CHANNEL,
  SESSION_MOVES_CHANGED_CHANNEL,
  SYNC_FOR_MOVE_CHANNEL,
  TAKE_OPENING_CHANNEL,
  type PineSessionMovesApi,
  type SessionMovesChange,
} from "../shared/sessionMoves";
import type { PineTransport } from "./pineApi";

export function createSessionMovesApi(
  transport: PineTransport,
): PineSessionMovesApi {
  return {
    environments: (request) =>
      transport.invoke(LIST_ENVIRONMENTS_CHANNEL, request),
    list: (projectId) =>
      transport.invoke(LIST_SESSION_MOVES_CHANNEL, { projectId }),
    onChanged: (listener) => {
      const handler = (_event: unknown, change: SessionMovesChange) =>
        listener(change);
      transport.on(SESSION_MOVES_CHANGED_CHANNEL, handler);
      return () =>
        transport.removeListener(SESSION_MOVES_CHANGED_CHANNEL, handler);
    },
    move: (request) => transport.invoke(MOVE_SESSION_CHANNEL, request),
    cancel: (request) => transport.invoke(CANCEL_SESSION_MOVE_CHANNEL, request),
    moveBack: (request) => transport.invoke(MOVE_SESSION_BACK_CHANNEL, request),
    syncNow: (projectId, onDevice) =>
      transport.invoke(SYNC_FOR_MOVE_CHANNEL, {
        projectId,
        ...(onDevice ? { onDevice } : {}),
      }),
    findMoved: (request) =>
      transport.invoke(FIND_MOVED_SESSION_CHANNEL, request),
    sendDraft: (request) => transport.invoke(SEND_DRAFT_CHANNEL, request),
    takeOpening: (id) => transport.invoke(TAKE_OPENING_CHANNEL, { id }),
  };
}

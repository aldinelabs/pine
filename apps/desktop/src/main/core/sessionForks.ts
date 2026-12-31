import type {
  ForkSessionRequest,
  ForkSessionResult,
} from "../../shared/sessions";
import type { PineCore } from "./pineCore";

/** The part of PineCore a copy needs. */
interface ForkPorts {
  assistant: Pick<PineCore["assistant"], "isConversation">;
  notifyLibraryChanged: PineCore["notifyLibraryChanged"];
  repository: Pick<
    PineCore["repository"],
    | "get"
    | "updatePinnedSessions"
    | "updateSessionGroups"
    | "updateSessionParents"
  >;
  runtimes: Pick<PineCore["runtimes"], "forkSession">;
  wechat: Pick<PineCore["wechat"], "sessionRelayed">;
}

/**
 * Copies a conversation and lists the copy where the original is: in the same
 * folder, pinned if the original is, and under the same parent if it is a
 * sub-session. The original's own sub-sessions stay with it.
 */
export async function forkSessionInPlace(
  core: ForkPorts,
  clientId: number,
  { name, projectId, sessionId }: ForkSessionRequest,
): Promise<ForkSessionResult> {
  const { repository } = core;
  // The Orchestrator has one conversation.
  if (await core.assistant.isConversation(sessionId, projectId))
    throw new Error("The Orchestrator's conversation cannot be copied.");
  const session = await core.runtimes.forkSession(
    clientId,
    projectId,
    sessionId,
    name,
  );
  const original = await repository.get(projectId);

  const parent = original.sessionParents?.[sessionId];
  if (parent) {
    const parentProject = original.sessionParentProjects?.[sessionId];
    await repository.updateSessionParents(
      projectId,
      (parents) => ({ ...parents, [session.id]: parent }),
      parentProject ? { [session.id]: parentProject } : {},
    );
  }
  const groups = original.sessionGroups ?? [];
  if (groups.some((group) => group.sessionIds.includes(sessionId)))
    await repository.updateSessionGroups(
      projectId,
      groups.map((group) => ({
        ...group,
        sessionIds: group.sessionIds.flatMap((id) =>
          id === sessionId ? [id, session.id] : [id],
        ),
      })),
    );
  const pinnedAt = original.pinnedSessions?.[sessionId];
  if (pinnedAt)
    await repository.updatePinnedSessions(projectId, (pins) => ({
      ...pins,
      [session.id]: pinnedAt,
    }));
  // A copy of a conversation that WeChat had a part in is held to its limits.
  await core.wechat.sessionRelayed(sessionId, session.id, projectId);

  core.notifyLibraryChanged("sessions", clientId);
  core.notifyLibraryChanged("projects", clientId);
  return { session, project: await repository.get(projectId) };
}

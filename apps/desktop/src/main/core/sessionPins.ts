import type { PineProject } from "../../shared/projects";
import type { PineCore } from "./pineCore";

/** The part of PineCore the pins need. */
interface PinPorts {
  notifyLibraryChanged: PineCore["notifyLibraryChanged"];
  repository: Pick<PineCore["repository"], "get" | "updatePinnedSessions">;
}

/** Drops the pins of sessions that left the project. */
export async function forgetPins(
  core: PinPorts,
  project: Pick<PineProject, "id" | "pinnedSessions">,
  sessionIds: string[],
): Promise<void> {
  if (!sessionIds.some((id) => project.pinnedSessions?.[id])) return;
  await core.repository.updatePinnedSessions(project.id, (pins) => {
    for (const id of sessionIds) delete pins[id];
    return pins;
  });
  core.notifyLibraryChanged("projects");
}

/** A pinned session stays pinned when it moves to another project. */
export async function movePin(
  core: PinPorts,
  sessionId: string,
  fromProjectId: string,
  projectId: string,
): Promise<void> {
  const from = await core.repository.get(fromProjectId);
  const pinnedAt = from.pinnedSessions?.[sessionId];
  if (!pinnedAt) return;
  await core.repository.updatePinnedSessions(projectId, (pins) => ({
    ...pins,
    [sessionId]: pinnedAt,
  }));
  await forgetPins(core, from, [sessionId]);
}

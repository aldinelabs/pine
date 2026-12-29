import { realpath } from "node:fs/promises";
import type { AgentFolderGrant, AttachedProjectGrant } from "../protocol";

/** Folders as the access policy and the sandbox compare them. */
export async function canonicalFolderGrants(
  projects: readonly AttachedProjectGrant[],
): Promise<AgentFolderGrant[]> {
  const folders = await Promise.all(
    projects
      .flatMap((project) => project.folders)
      .map(async ({ access, path }) => {
        const canonical = await realpath(path).catch(() => null);
        return canonical ? [{ access, path: canonical }] : [];
      }),
  );
  return folders.flat();
}

/**
 * Which projects are attached and what they share now. It is a notice, not
 * part of the system prompt, because attaching happens mid-conversation.
 */
export function attachedProjectsNotice(
  attached: ReadonlyMap<string, string>,
  granted: readonly AttachedProjectGrant[],
): string | undefined {
  if (attached.size === 0) return undefined;
  const byId = new Map(granted.map((project) => [project.id, project]));
  const lines = [...attached].flatMap(([id, name]) => {
    const project = byId.get(id);
    const label = `- ${JSON.stringify(project?.name ?? name)} (project id: ${id})`;
    if (!project) return [`${label}: not on this device, so it shares nothing`];
    if (project.folders.length === 0)
      return [`${label}: none of its folders is available`];
    return [
      label,
      ...project.folders.map(
        ({ access, path }) => `  - ${JSON.stringify(path)} (${access})`,
      ),
    ];
  });
  return [
    "The user attached these projects to this conversation. Their folders are shared project folders here, next to those of this session's own project, so file tools and the ordinary shell work in them with the access shown. The working directory stays the same; use absolute paths.",
    ...lines,
  ].join("\n");
}

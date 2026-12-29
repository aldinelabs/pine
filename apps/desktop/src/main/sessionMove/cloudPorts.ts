import path from "node:path";
import { SessionMover } from "../../../../../packages/workspace-sync/src/sessionMove";
import type { AccountDeviceView } from "../../shared/accountSync";
import type { PineProject } from "../../shared/projects";
import type { AccountSync } from "../sync/accountSync";
import type { AskingDevices } from "./askingDevices";
import {
  createSessionMovePorts,
  followSync,
  type SessionMovePorts,
} from "./ports";

export interface CloudMoveParts {
  device: { id: string; name: string };
  asking: Pick<AskingDevices, "list">;
  sync: () => AccountSync | undefined;
  project(projectId: string): Promise<PineProject>;
  /** Holds what is known of workspaces that are not here. */
  directory: string;
}

/**
 * Moving conversations as the account's machine in the cloud. It reaches no
 * other device: they come to it, and say who they are. All workspaces of the
 * account count as being here, and come once a conversation needs them.
 */
export function createCloudMovePorts(parts: CloudMoveParts): SessionMovePorts {
  const { device, asking, sync } = parts;
  const unreachable = () =>
    Promise.reject(new Error("Pine Cloud cannot reach other devices."));
  const ports = createSessionMovePorts({
    links: {
      devices: () =>
        Promise.resolve({
          status: "ready" as const,
          devices: [
            {
              ...device,
              kind: "cloud" as const,
              createdAt: 0,
              lastSeenAt: Date.now(),
              isThisDevice: true,
              isPaired: false,
              isOnline: true,
            },
            ...asking
              .list()
              .map(
                ({ id, name, firstSeenAt, lastSeenAt }): AccountDeviceView => ({
                  id,
                  name,
                  kind: "desktop",
                  createdAt: firstSeenAt,
                  lastSeenAt,
                  isThisDevice: false,
                  isPaired: false,
                  isOnline: false,
                }),
              ),
          ],
        }),
      paired: () => [],
      connect: () => {
        throw new Error("Pine Cloud cannot reach other devices.");
      },
      disconnect: () => undefined,
    },
    ownId: () => Promise.resolve(device.id),
    sync,
    project: (id) => parts.project(id),
  });
  const looked = new Map<string, number>();
  return {
    ...ports,
    invoke: unreachable,
    onChange: (listener) =>
      followSync(sync, listener, () => sync()?.accountCloud()),
    hasWorkspace: async (workspaceId) =>
      (await sync()?.hasWorkspace(workspaceId)) ?? false,
    openWorkspace: async (workspaceId) => {
      const accountSync = sync();
      return (await accountSync?.hasWorkspace(workspaceId))
        ? accountSync?.openWorkspace(workspaceId)
        : undefined;
    },
    async openArrivals(workspaceId) {
      const accountSync = sync();
      const cloud = accountSync?.accountCloud();
      if (!accountSync || !cloud) return [];
      const here = new Set(
        accountSync.status().projects.map((project) => project.workspaceId),
      );
      const opened: string[] = [];
      for (const { id, keyId, head } of await cloud.service.workspaces()) {
        if (
          here.has(id) ||
          keyId !== cloud.cipher.keyId ||
          (workspaceId !== undefined && workspaceId !== id) ||
          looked.get(id) === head
        )
          continue;
        const places = await new SessionMover({
          workspaceId: id,
          deviceId: device.id,
          ...cloud,
          statePath: path.join(parts.directory, `${id}.json`),
        }).places();
        const isArriving = [...places.values()].some(
          (place) => place?.state === "moving" && place.to === device.id,
        );
        if (isArriving) opened.push(await accountSync.openWorkspace(id));
        else looked.set(id, head);
      }
      return opened;
    },
  };
}

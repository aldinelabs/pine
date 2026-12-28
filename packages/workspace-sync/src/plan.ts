import type { BaseVersion, RemoteVersion, Version } from "./store";

/** What has to happen to one path so both sides are the same again. */
export type Step =
  | { kind: "nothing" }
  /** Both sides agree already; only the memory of it is out of date. */
  | { kind: "agree" }
  /** The cloud's version goes to this device. */
  | { kind: "write"; conflict?: "deleted-here" }
  /** Deleted in the cloud, so it is removed here too. */
  | { kind: "remove" }
  /** This device's version goes to the cloud. */
  | { kind: "upload"; conflict?: "deleted-there" }
  /** Deleted here, so it is removed from the cloud too. */
  | { kind: "retract" }
  /** Both sides have a different version. */
  | { kind: "merge" };

export function isSameVersion(
  a: Version | undefined,
  b: Version | undefined,
): boolean {
  if (!a || !b) return a === b;
  return a.hash === b.hash && a.isExecutable === b.isExecutable;
}

/**
 * The common ancestor as far as it can be trusted. Dropping it is always safe:
 * the path is then handled like in a first merge, which deletes nothing.
 */
export function trustedBase(
  base: BaseVersion | undefined,
  local: Version | undefined,
  remote: Version | undefined,
  startedAt: number,
): BaseVersion | undefined {
  if (!base) return undefined;
  if (!remote && base.isCloudUnsure) return undefined;
  if (!local && base.isLocalUnsure) return undefined;
  // The computer stopped before this file was surely on the disk.
  if (
    base.installedAt !== null &&
    base.installedAt < startedAt &&
    local?.hash !== base.hash
  )
    return undefined;
  return base;
}

export function decide(
  base: BaseVersion | undefined,
  local: Version | undefined,
  remote: RemoteVersion | undefined,
  isReadOnly: boolean,
): Step {
  if (isReadOnly) return decideReadOnly(base, local, remote);
  if (isSameVersion(local, remote))
    return isSameVersion(base, local) ? { kind: "nothing" } : { kind: "agree" };
  if (!base) {
    if (!remote) return { kind: "upload" };
    return local ? { kind: "merge" } : { kind: "write" };
  }
  if (!local)
    return remote!.hash === base.hash
      ? { kind: "retract" }
      : { kind: "write", conflict: "deleted-here" };
  if (!remote)
    return local.hash === base.hash
      ? { kind: "remove" }
      : { kind: "upload", conflict: "deleted-there" };
  if (isSameVersion(local, base)) return { kind: "write" };
  if (isSameVersion(remote, base)) return { kind: "upload" };
  return { kind: "merge" };
}

/** A read-only folder is a source: nothing from the cloud changes it. */
function decideReadOnly(
  base: BaseVersion | undefined,
  local: Version | undefined,
  remote: RemoteVersion | undefined,
): Step {
  if (isSameVersion(local, remote))
    return isSameVersion(base, local) ? { kind: "nothing" } : { kind: "agree" };
  if (!local)
    return base && remote!.hash === base.hash
      ? { kind: "retract" }
      : { kind: "nothing" };
  if (!remote)
    return base?.hash === local.hash ? { kind: "nothing" } : { kind: "upload" };
  if (isSameVersion(local, base)) return { kind: "nothing" };
  if (isSameVersion(remote, base)) return { kind: "upload" };
  return { kind: "merge" };
}

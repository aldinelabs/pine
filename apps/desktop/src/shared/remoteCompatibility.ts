import { isValidVersion, parseVersion } from "./semver";

/**
 * Whether `version` belongs to an earlier big release than `other`. While
 * Pine is at 0.x, each minor version is a big release. This is the only place
 * that decides what counts as one.
 */
export function isBigReleaseBehind(version: string, other: string): boolean {
  if (!isValidVersion(version) || !isValidVersion(other)) return false;
  const [major, minor] = parseVersion(version).core;
  const [otherMajor, otherMinor] = parseVersion(other).core;
  return major === otherMajor ? minor < otherMinor : major < otherMajor;
}

/**
 * Whether Remote Control has to wait for an update: the remote page is a big
 * release ahead of this Pine, and so is the release Pine can install. The
 * page deploys some minutes before a release's installers are out; until then
 * there is nothing to update to, so Remote Control stays on.
 */
export function needsUpdateForRemote(versions: {
  installed: string;
  page: string;
  released: string;
}): boolean {
  return (
    isBigReleaseBehind(versions.installed, versions.page) &&
    isBigReleaseBehind(versions.installed, versions.released)
  );
}

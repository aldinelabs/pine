import { compareVersions, isValidVersion } from "../shared/semver.ts";

/** The fields of a GitHub release this needs. */
export interface PublishedRelease {
  draft: boolean;
  tag_name: string;
}

/** The releases to make patches from: the newest ones before `version`. */
export function deltaBases(
  releases: readonly PublishedRelease[],
  version: string,
  limit: number,
): { tag: string; version: string }[] {
  return releases
    .filter((release) => !release.draft)
    .map(({ tag_name: tag }) => ({ tag, version: tag.replace(/^v/, "") }))
    .filter(
      (release) =>
        isValidVersion(release.version) &&
        compareVersions(release.version, version) < 0,
    )
    .sort((left, right) => compareVersions(right.version, left.version))
    .slice(0, limit);
}

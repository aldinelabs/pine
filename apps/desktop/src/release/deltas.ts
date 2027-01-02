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

/**
 * Runs `run` for `limit` items at a time. Returns the results in the order of
 * the items, up to the first one that `isEnd` accepts; no item starts once
 * such a result is known.
 */
export async function mapUntil<Item, Result>(
  items: readonly Item[],
  limit: number,
  run: (item: Item) => Promise<Result>,
  isEnd: (result: Result) => boolean,
): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  let end = items.length;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < end) {
        const index = next++;
        const result = await run(items[index]);
        results[index] = result;
        if (isEnd(result)) end = Math.min(end, index);
      }
    }),
  );
  return results.slice(0, end);
}

/** Runs `run` again after each of the pauses while it fails. */
export async function retry<Result>(
  run: () => Promise<Result>,
  pauses: readonly number[],
  beforePause: (error: unknown, pause: number) => Promise<void>,
): Promise<Result> {
  for (const pause of pauses) {
    try {
      return await run();
    } catch (error) {
      await beforePause(error, pause);
    }
  }
  return run();
}

interface PublishedDeltas {
  assets: Record<string, { url: string }>;
  deltas?: Record<string, { from: string }[]>;
}

/**
 * Adds patches to a published manifest, which keeps the ones it has. They lie
 * beside the platform's installer. Returns the versions they start from.
 */
export function addDeltas(
  manifest: PublishedDeltas,
  platform: string,
  created: readonly { file: string; from: string }[],
): string[] {
  const published = manifest.deltas?.[platform] ?? [];
  const added = created
    .filter(({ from }) => !published.some((delta) => delta.from === from))
    .map(({ file, ...delta }) => ({
      ...delta,
      url: new URL(file, manifest.assets[platform].url).href,
    }));
  manifest.deltas = {
    ...manifest.deltas,
    [platform]: [...published, ...added].sort((left, right) =>
      compareVersions(right.from, left.from),
    ),
  };
  return added.map(({ from }) => from);
}

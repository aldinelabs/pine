import { z } from "zod";
import {
  PINE_POWERSHELL,
  pinePowerShellRelease,
  type PinePowerShellRelease,
} from "../agent/pinePowerShell";
import { compareVersions } from "../shared/semver";

const LOOKUP_TIMEOUT_MS = 20_000;
/** Microsoft's record of the newest stable release. */
export const STABLE_RELEASE_URL = "https://aka.ms/pwsh-buildinfo-stable";
export const GITHUB_RELEASE_URL =
  "https://api.github.com/repos/PowerShell/PowerShell/releases/tags/";

const stableSchema = z.object({
  BaseUrl: z.url({ protocol: /^https$/ }),
  ReleaseTag: z.string(),
});
const releaseSchema = z.object({
  assets: z.array(
    z.object({
      name: z.string(),
      size: z.number().int().positive(),
      digest: z.string().nullish(),
    }),
  ),
});

async function getJson(fetchJson: typeof fetch, url: string): Promise<unknown> {
  const response = await fetchJson(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
  });
  if (!response.ok)
    throw new Error(`${new URL(url).host} answered HTTP ${response.status}`);
  return await response.json();
}

/**
 * The newest PowerShell 7 to download, or undefined when `current` is at least
 * as new. 8 and later are left alone: they may change what commands mean. The
 * checksum comes from GitHub, never from where the file comes from. When either
 * cannot be learned, it is the release this version of Pine knows.
 */
export async function findPowerShellRelease(
  fetchJson: typeof fetch,
  current?: string,
): Promise<PinePowerShellRelease | undefined> {
  let release: PinePowerShellRelease = PINE_POWERSHELL;
  try {
    const stable = stableSchema.parse(
      await getJson(fetchJson, STABLE_RELEASE_URL),
    );
    const version = /^v(7\.\d+\.\d+)$/.exec(stable.ReleaseTag)?.[1];
    if (version && current && compareVersions(version, current) <= 0)
      return undefined;
    if (version && compareVersions(version, release.version) > 0) {
      const { fileName } = pinePowerShellRelease(version, release);
      const { assets } = releaseSchema.parse(
        await getJson(fetchJson, `${GITHUB_RELEASE_URL}v${version}`),
      );
      const asset = assets.find(({ name }) => name === fileName);
      const sha256 = /^sha256:([0-9a-f]{64})$/.exec(asset?.digest ?? "")?.[1];
      if (!asset || !sha256)
        throw new Error(`GitHub has no checksum for ${fileName}`);
      release = pinePowerShellRelease(
        version,
        { sha256, size: asset.size },
        stable.BaseUrl,
      );
    }
  } catch (error) {
    console.warn("Could not look up the newest PowerShell 7.", error);
  }
  return current && compareVersions(release.version, current) <= 0
    ? undefined
    : release;
}

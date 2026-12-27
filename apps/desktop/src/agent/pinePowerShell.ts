import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { compareVersions, isValidVersion } from "../shared/semver";

/**
 * The PowerShell 7 Pine downloads for itself on Windows computers that have
 * only Windows PowerShell 5.1: the portable package Microsoft publishes with
 * each release (MIT license, listed in the About page's notice). `sha256` is
 * from the `hashes.sha256` of that release on GitHub and holds for both
 * addresses. `url` is the one Microsoft's own installers and container images
 * use, because GitHub is often unreachable in mainland China. `mirrorUrl` is
 * Tsinghua University's mirror, much faster there; it keeps only the newest
 * release, so the file goes away once PowerShell has a newer one.
 */
export const PINE_POWERSHELL = {
  version: "7.7.1",
  fileName: "PowerShell-7.7.1-win-x64.zip",
  sha256: "8f4c3878c8da9a5a599c23294fd585ab3c4269a4ec140cf18b7904cdca132a48",
  size: 115_465_936,
  url: "https://powershellinfraartifacts-gkhedzdeaghdezhr.z01.azurefd.net/install/v7.7.1/PowerShell-7.7.1-win-x64.zip",
  mirrorUrl:
    "https://mirrors.tuna.tsinghua.edu.cn/github-release/PowerShell/PowerShell/v7.7.1%20Release%20of%20PowerShell/PowerShell-7.7.1-win-x64.zip",
} as const;

/** Tells the agent process where Pine keeps its own PowerShell. */
export const PINE_POWERSHELL_DIRECTORY_ENV = "PINE_POWERSHELL_DIRECTORY";

/** One folder per version, complete as soon as it exists under its name. */
export function pinePowerShellExecutable(
  directory: string,
  version: string = PINE_POWERSHELL.version,
): string {
  return path.join(directory, version, "pwsh.exe");
}

/**
 * Pine's own PowerShell 7, once it has been downloaded. After an update of
 * Pine that brings a newer one, the older one serves until that has arrived.
 */
export function findPinePowerShell(
  directory: string | undefined = process.env[PINE_POWERSHELL_DIRECTORY_ENV],
): string | undefined {
  if (!directory) return undefined;
  let versions: string[];
  try {
    versions = readdirSync(directory).filter(isValidVersion);
  } catch {
    return undefined;
  }
  return versions
    .sort((left, right) => compareVersions(right, left))
    .map((version) => pinePowerShellExecutable(directory, version))
    .find((executable) => existsSync(executable));
}

/**
 * What the sandbox account must be able to read to start this shell. Pine's
 * data folder is closed to it, unlike the folders PowerShell installs into.
 */
export function pinePowerShellRuntimePaths(
  executable: string,
  directory: string | undefined = process.env[PINE_POWERSHELL_DIRECTORY_ENV],
): string[] {
  const folder = path.dirname(executable);
  return directory && path.dirname(folder) === path.normalize(directory)
    ? [folder]
    : [];
}

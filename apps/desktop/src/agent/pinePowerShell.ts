import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { compareVersions, isValidVersion } from "../shared/semver";

/** One release of the portable PowerShell 7 package for Windows. */
export interface PinePowerShellRelease {
  version: string;
  fileName: string;
  sha256: string;
  size: number;
  /** Microsoft's address: GitHub is often unreachable in mainland China. */
  url: string;
  /**
   * Tsinghua University's mirror, much faster there. It keeps only the newest
   * release.
   */
  mirrorUrl: string;
}

export function pinePowerShellRelease(
  version: string,
  { sha256, size }: { sha256: string; size: number },
  baseUrl = "https://powershellinfraartifacts-gkhedzdeaghdezhr.z01.azurefd.net/install",
): PinePowerShellRelease {
  const fileName = `PowerShell-${version}-win-x64.zip`;
  return {
    version,
    fileName,
    sha256,
    size,
    url: `${baseUrl}/v${version}/${fileName}`,
    mirrorUrl: `https://mirrors.tuna.tsinghua.edu.cn/github-release/PowerShell/PowerShell/v${version}%20Release%20of%20PowerShell/${fileName}`,
  };
}

/**
 * The PowerShell 7 Pine downloads for itself on Windows computers that have
 * only Windows PowerShell 5.1, when it cannot learn of a newer one: the
 * portable package Microsoft publishes with each release (MIT license, listed
 * in the About page's notice). The checksum is the one GitHub's release has.
 */
export const PINE_POWERSHELL = pinePowerShellRelease("7.7.1", {
  sha256: "8f4c3878c8da9a5a599c23294fd585ab3c4269a4ec140cf18b7904cdca132a48",
  size: 115_465_936,
});

/** Tells the agent process where Pine keeps its own PowerShell. */
export const PINE_POWERSHELL_DIRECTORY_ENV = "PINE_POWERSHELL_DIRECTORY";

/** One folder per version, complete as soon as it exists under its name. */
export function pinePowerShellExecutable(
  directory: string,
  version: string,
): string {
  return path.join(directory, version, "pwsh.exe");
}

/**
 * Pine's own PowerShell 7, once it has been downloaded. An older one serves
 * until a newer one has arrived.
 */
export function findPinePowerShell(
  directory: string | undefined = process.env[PINE_POWERSHELL_DIRECTORY_ENV],
): string | undefined {
  const version = directory && findPinePowerShellVersion(directory);
  return version ? pinePowerShellExecutable(directory, version) : undefined;
}

/** The newest version that is complete in Pine's folder. */
export function findPinePowerShellVersion(
  directory: string,
): string | undefined {
  let versions: string[];
  try {
    versions = readdirSync(directory).filter(isValidVersion);
  } catch {
    return undefined;
  }
  return versions
    .sort((left, right) => compareVersions(right, left))
    .find((version) =>
      existsSync(pinePowerShellExecutable(directory, version)),
    );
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

/**
 * Whether this PowerShell 7 is one user's alone, so that the sandbox account
 * cannot start it: a Store package, which winget also installs and Windows
 * registers for one user, or one in the user's own folder, as from scoop.
 */
export function isPersonalPowerShell(
  executable: string,
  home: string = os.homedir(),
): boolean {
  if (executable.toLowerCase().split(/[\\/]/).includes("windowsapps"))
    return true;
  const fromHome = path.win32.relative(home, executable);
  return (
    fromHome !== "" &&
    !path.win32.isAbsolute(fromHome) &&
    fromHome.split("\\")[0] !== ".."
  );
}

/** Where the installers for all users put PowerShell 7. */
export function sharedPowerShell7(
  environment: NodeJS.ProcessEnv = process.env,
): string | undefined {
  const { ProgramFiles } = environment;
  return ProgramFiles
    ? path.join(ProgramFiles, "PowerShell", "7", "pwsh.exe")
    : undefined;
}

import { execFile } from "node:child_process";
import { access, mkdir, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import {
  PINE_POWERSHELL,
  pinePowerShellExecutable,
} from "../agent/pinePowerShell";
import { DownloadConnectionError, downloadResumable } from "./updateDownload";

const execFileAsync = promisify(execFile);
const CONNECTION_RETRY_MS = 30 * 60_000;
/** Fewer than usual: the other address is a better next attempt. */
const MIRROR_RETRY_MS = [1_000, 2_000] as const;
const RENAME_RETRY_MS = [200, 500, 1_000, 2_000, 5_000] as const;

export interface PinePowerShellOptions {
  /** Pine's own folder for it, shared by everyone using this computer. */
  directory: string;
  fetch: typeof fetch;
  /** What to download; only tests use anything but the real package. */
  archive?: { mirrorUrl: string; sha256: string; size: number; url: string };
  hasPowerShell7?: () => Promise<boolean>;
  platform?: NodeJS.Platform;
  /** Try the mirror in mainland China first. */
  preferMirror?: boolean;
  readVersion?: (executable: string) => Promise<string>;
  retryDelaysMs?: readonly number[];
  unpack?: (archive: string, folder: string) => Promise<void>;
}

async function exists(file: string): Promise<boolean> {
  return await access(file).then(
    () => true,
    () => false,
  );
}

/** Whether the computer has one, looked for where the agent's tools look. */
export async function hasInstalledPowerShell7(
  environment: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync("where", ["pwsh.exe"], {
      env: environment,
      windowsHide: true,
    });
    const [first] = stdout.trim().split(/\r?\n/);
    if (first && (await exists(first))) return true;
  } catch {
    // `where` fails when it finds nothing.
  }
  const { ProgramFiles } = environment;
  return ProgramFiles
    ? await exists(path.join(ProgramFiles, "PowerShell", "7", "pwsh.exe"))
    : false;
}

/** Windows has carried tar, which also reads zip files, since 2018. */
async function unpackZip(archive: string, folder: string): Promise<void> {
  const tar = path.join(
    process.env.SystemRoot ?? "C:\\Windows",
    "System32",
    "tar.exe",
  );
  // tar reads its arguments in the system's code page, which may lack the
  // characters of the user's name, so no argument holds a full path.
  await execFileAsync(tar, ["-xf", path.relative(folder, archive)], {
    cwd: folder,
    windowsHide: true,
  });
}

async function readPowerShellVersion(executable: string): Promise<string> {
  const { stdout } = await execFileAsync(
    executable,
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$PSVersionTable.PSVersion.ToString()",
    ],
    {
      env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: "1" },
      timeout: 60_000,
      windowsHide: true,
    },
  );
  return stdout.trim();
}

/** A virus scanner may still hold files that were just written. */
async function renameFolder(from: string, to: string): Promise<void> {
  for (const delay of RENAME_RETRY_MS) {
    try {
      return await rename(from, to);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  await rename(from, to);
}

/** Leaves only the current version. Before any session runs an older one. */
async function removeOthers(directory: string): Promise<void> {
  for (const name of await readdir(directory)) {
    if (name === PINE_POWERSHELL.version) continue;
    await rm(path.join(directory, name), {
      force: true,
      recursive: true,
    }).catch(() => undefined);
  }
}

/**
 * Both addresses have the same file, so the second goes on where the first
 * stopped. It fails only when Microsoft's address does.
 */
async function download(
  options: PinePowerShellOptions,
  destination: string,
): Promise<void> {
  const { mirrorUrl, sha256, size, url } = options.archive ?? PINE_POWERSHELL;
  const from = (address: string, retryDelaysMs?: readonly number[]) =>
    downloadResumable({
      destination,
      expected: { algorithm: "sha256", digest: sha256, size },
      fetch: options.fetch,
      onProgress: () => undefined,
      ...(retryDelaysMs ? { retryDelaysMs } : {}),
      url: address,
    });
  if (options.preferMirror) {
    try {
      return await from(mirrorUrl, options.retryDelaysMs ?? MIRROR_RETRY_MS);
    } catch (error) {
      console.warn("The PowerShell mirror failed; asking Microsoft.", error);
    }
  }
  await from(url, options.retryDelaysMs);
}

export type PinePowerShellResult = "not-needed" | "present" | "downloaded";

/**
 * Gives Pine a PowerShell 7 of its own when the computer has none. It stays in
 * Pine's data folder and is not added to PATH, so nothing else sees it.
 * Sessions opened once the folder is there use it; until then, and whenever
 * this fails, they run Windows PowerShell 5.1.
 */
export async function ensurePinePowerShell(
  options: PinePowerShellOptions,
): Promise<PinePowerShellResult> {
  const { directory } = options;
  if ((options.platform ?? process.platform) !== "win32") return "not-needed";
  if (await exists(pinePowerShellExecutable(directory))) {
    await removeOthers(directory);
    return "present";
  }
  if (await (options.hasPowerShell7 ?? hasInstalledPowerShell7)())
    return "not-needed";

  const archive = path.join(directory, PINE_POWERSHELL.fileName);
  await download(options, archive);
  // An earlier attempt may have stopped halfway through unpacking.
  const unpacked = path.join(directory, `${PINE_POWERSHELL.version}.partial`);
  await rm(unpacked, { force: true, recursive: true });
  await mkdir(unpacked, { recursive: true });
  try {
    await (options.unpack ?? unpackZip)(archive, unpacked);
    const version = await (options.readVersion ?? readPowerShellVersion)(
      path.join(unpacked, "pwsh.exe"),
    );
    if (version !== PINE_POWERSHELL.version)
      throw new Error(`The downloaded PowerShell reports version ${version}`);
    const folder = path.dirname(pinePowerShellExecutable(directory));
    // Here without its program: something removed that alone.
    await rm(folder, { force: true, recursive: true });
    await renameFolder(unpacked, folder);
  } catch (error) {
    await rm(unpacked, { force: true, recursive: true }).catch(() => undefined);
    throw error;
  }
  // An older version may be in use; the next start removes it.
  await rm(archive, { force: true }).catch(() => undefined);
  return "downloaded";
}

/**
 * Runs `ensurePinePowerShell` in the background. A lost connection is tried
 * again later; any other failure waits for the next start of Pine, because a
 * new attempt may download everything again.
 */
export function startPinePowerShell(
  options: PinePowerShellOptions,
  retryMs: number = CONNECTION_RETRY_MS,
): void {
  void ensurePinePowerShell(options).catch((error: unknown) => {
    console.error("Could not set up Pine's PowerShell 7.", error);
    if (error instanceof DownloadConnectionError)
      setTimeout(() => startPinePowerShell(options, retryMs), retryMs).unref();
  });
}

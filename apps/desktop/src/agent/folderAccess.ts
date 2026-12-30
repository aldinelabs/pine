import { realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { FolderAccessState, FolderGrant } from "../shared/folderAccess";
import { pathContains } from "./tool-access-policy";

export interface FolderAccessPlaces {
  agentDir: string;
  home?: string;
  platform?: NodeJS.Platform;
}

/** Below the home folder: keys, tokens, and the browsers' stored sign-ins. */
const HOME_KEY_PLACES = [
  ".ssh",
  ".gnupg",
  ".password-store",
  ".aws",
  ".azure",
  ".kube",
  ".docker",
  ".oci",
  ".terraform.d",
  ".1password",
  ".mozilla",
  ".cargo/credentials.toml",
  ".gem/credentials",
  ".config/1Password",
  ".config/age",
  ".config/BraveSoftware",
  ".config/chromium",
  ".config/gcloud",
  ".config/gh",
  ".config/google-chrome",
  ".config/microsoft-edge",
  ".config/op",
  ".config/rclone",
  ".config/sops",
  ".local/share/keyrings",
  "Library/Keychains",
  "Library/Cookies",
  "Library/Safari",
  "Library/Containers/com.apple.Safari",
  "Library/Application Support/1Password",
  "Library/Application Support/Arc",
  "Library/Application Support/Bitwarden",
  "Library/Application Support/BraveSoftware",
  "Library/Application Support/Chromium",
  "Library/Application Support/Firefox",
  "Library/Application Support/Google/Chrome",
  "Library/Application Support/Microsoft Edge",
  "Library/Application Support/com.apple.TCC",
  "Library/Group Containers/2BUA8C4S2C.com.1password",
  "AppData/Local/BraveSoftware",
  "AppData/Local/Google/Chrome",
  "AppData/Local/Microsoft/Credentials",
  "AppData/Local/Microsoft/Edge",
  "AppData/Local/Microsoft/Vault",
  "AppData/Roaming/Microsoft/Credentials",
  "AppData/Roaming/Microsoft/Crypto",
  "AppData/Roaming/Microsoft/Protect",
  "AppData/Roaming/Microsoft/SystemCertificates",
  "AppData/Roaming/Microsoft/Vault",
  "AppData/Roaming/Mozilla",
  "AppData/Roaming/gnupg",
] as const;

const SYSTEM_KEY_PLACES: Partial<Record<NodeJS.Platform, readonly string[]>> = {
  darwin: [
    "/Library/Keychains",
    "/System",
    "/etc/ssh",
    "/etc/ssl",
    "/etc/master.passwd",
    "/private/var/db",
    "/private/var/root",
  ],
  linux: [
    "/boot",
    "/dev",
    "/etc/shadow",
    "/etc/ssh",
    "/etc/ssl",
    "/proc",
    "/root",
    "/run",
    "/sys",
    "/var/lib",
  ],
  win32: ["C:\\Windows", "C:\\ProgramData\\Microsoft"],
};

/** Folders with these names hold keys wherever they are, backups included. */
const KEY_FOLDER_NAMES = new Set([".ssh", ".gnupg", ".password-store"]);

/** macOS shows the data volume's folders at the root and under this path. */
const MACOS_DATA_VOLUME = "/System/Volumes/Data";

/** Resolves links and the case on disk; undefined when nothing is there. */
function canonical(target: string): string | undefined {
  try {
    return realpathSync.native(target);
  } catch {
    return undefined;
  }
}

/** One spelling per folder, for comparing only. */
function comparable(target: string, platform: NodeJS.Platform): string {
  let result = target;
  if (platform === "darwin" && pathContains(MACOS_DATA_VOLUME, result))
    result = path.join("/", path.relative(MACOS_DATA_VOLUME, result));
  return platform === "linux" ? result : result.normalize("NFC").toLowerCase();
}

export type FolderProblem =
  | "disk"
  | "home"
  | "pine-data"
  | "keys"
  /** The sandbox cannot be told about a path spelled like this. */
  | "unsupported-name";

/**
 * Why a canonical folder cannot be opened for a conversation. A folder that
 * contains a protected place is refused like the place itself, because a
 * grant always covers everything below it.
 */
export function folderProblem(
  folder: string,
  {
    agentDir,
    home = os.homedir(),
    platform = process.platform,
  }: FolderAccessPlaces,
): FolderProblem | undefined {
  const target = comparable(folder, platform);
  /** Both as written and where a link leads. */
  const spellings = (place: string) =>
    [place, canonical(place)].flatMap((spelling) =>
      spelling ? [comparable(spelling, platform)] : [],
    );
  const covers = (place: string) =>
    spellings(place).some((spelling) => pathContains(target, spelling));
  const overlaps = (place: string) =>
    covers(place) ||
    spellings(place).some((spelling) => pathContains(spelling, target));

  if (
    target === path.parse(target).root ||
    (platform === "darwin" &&
      (target === "/volumes" || path.dirname(target) === "/volumes"))
  )
    return "disk";
  if (covers(home)) return "home";
  if (overlaps(path.dirname(agentDir))) return "pine-data";
  if (
    target.split(/[\\/]/).some((segment) => KEY_FOLDER_NAMES.has(segment)) ||
    HOME_KEY_PLACES.some((place) => overlaps(path.join(home, place))) ||
    // On a server, root's home is itself one of the system's places.
    SYSTEM_KEY_PLACES[platform]?.some(
      (place) =>
        !pathContains(
          comparable(place, platform),
          comparable(home, platform),
        ) && overlaps(place),
    )
  )
    return "keys";
  // The two spellings createSandboxConfig refuses; granting one would stop
  // every ordinary command of the conversation.
  if (/[*?[\]\x00-\x1f]/.test(folder)) return "unsupported-name";
  for (
    let ancestor = path.dirname(folder);
    ancestor !== path.dirname(ancestor);
    ancestor = path.dirname(ancestor)
  )
    if (!/[A-Za-z0-9]/.test(ancestor)) return "unsupported-name";
  return undefined;
}

/** A requested path as the folder it really is, or null when none is there. */
export function resolveFolder(
  requested: string,
  cwd: string,
  home = os.homedir(),
): string | null {
  const expanded = /^~(?:[\\/]|$)/u.test(requested)
    ? path.join(home, requested.slice(1))
    : requested;
  const folder = canonical(path.resolve(cwd, expanded));
  if (!folder) return null;
  try {
    return statSync(folder).isDirectory() ? folder : null;
  } catch {
    return null;
  }
}

/**
 * The grants in force now, checked again at every use: a folder replaced by a
 * link since the user agreed to it no longer is what they agreed to.
 */
export function usableFolderGrants(
  granted: readonly FolderGrant[],
  places: FolderAccessPlaces,
): FolderGrant[] {
  return granted.filter(
    ({ path: folder }) =>
      canonical(folder) === folder && !folderProblem(folder, places),
  );
}

/** Whether folders that are already open give this access. */
export function coversFolder(
  open: readonly FolderGrant[],
  { access, path: folder }: FolderGrant,
): boolean {
  return open.some(
    (grant) =>
      pathContains(grant.path, folder) &&
      (access === "read-only" || grant.access === "read-write"),
  );
}

/**
 * Whether the user already said no to this. Asking for a wider folder around
 * a refused one is the same question again; a folder inside it is narrower.
 */
export function isRefused(
  refused: readonly FolderGrant[],
  { access, path: folder }: FolderGrant,
): boolean {
  return refused.some(
    (refusal) =>
      pathContains(folder, refusal.path) &&
      (refusal.access === "read-only" || access === "read-write"),
  );
}

/** Drops folders another one in the list already covers. */
export function distinctFolders(
  folders: readonly FolderGrant[],
): FolderGrant[] {
  return folders.filter(
    (folder, index) =>
      !folders.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          coversFolder([other], folder) &&
          // Of two equal ones, the first stays.
          (!coversFolder([folder], other) || otherIndex < index),
      ),
  );
}

/** The state after the user answered a request with `allowed`. */
export function afterFolderAnswer(
  state: FolderAccessState,
  requested: readonly FolderGrant[],
  allowed: readonly FolderGrant[],
): FolderAccessState {
  const refused = requested.flatMap((folder): FolderGrant[] => {
    const given = allowed.find(({ path: other }) => other === folder.path);
    if (!given) return [{ path: folder.path, access: "read-only" }];
    return given.access === folder.access
      ? []
      : [{ path: folder.path, access: "read-write" }];
  });
  return {
    granted: distinctFolders([...state.granted, ...allowed]),
    refused: withRefusals(state.refused, refused),
  };
}

/** The state after the user took a folder back; it is not asked for again. */
export function afterFolderRevoked(
  state: FolderAccessState,
  folder: string,
): FolderAccessState {
  return {
    granted: state.granted.filter((grant) => grant.path !== folder),
    refused: withRefusals(state.refused, [
      { path: folder, access: "read-only" },
    ]),
  };
}

function withRefusals(
  existing: readonly FolderGrant[],
  added: readonly FolderGrant[],
): FolderGrant[] {
  const byPath = new Map(existing.map((refusal) => [refusal.path, refusal]));
  for (const refusal of added)
    if (byPath.get(refusal.path)?.access !== "read-only")
      byPath.set(refusal.path, refusal);
  return [...byPath.values()];
}

/** Which folders the conversation has beyond its project, as a notice. */
export function grantedFoldersNotice(
  granted: readonly FolderGrant[],
): string | undefined {
  if (granted.length === 0) return undefined;
  return [
    "The user opened these folders outside the project for this conversation. File tools and the ordinary shell work in them with the access shown; use absolute paths.",
    ...granted.map(
      ({ access, path: folder }) => `- ${JSON.stringify(folder)} (${access})`,
    ),
  ].join("\n");
}

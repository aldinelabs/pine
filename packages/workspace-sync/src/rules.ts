import type { SkipReason } from "./types";

/**
 * What Pine leaves out without being told. When in doubt a file is uploaded:
 * an unneeded file costs space, a missing one costs trust.
 */

/** Files above this size are listed for the person to decide. */
export const LARGE_FILE_BYTES = 200 * 1024 * 1024;

export const TEMPORARY_PREFIX = ".pine-sync-";
export const OWN_TEMPORARY = /^\.pine-sync-[0-9a-f]{16}\.tmp$/;

const REBUILDABLE_DIRECTORIES = new Set([
  "node_modules",
  "bower_components",
  "jspm_packages",
  ".pnpm-store",
  ".npm",
  "__pycache__",
  "__pypackages__",
  ".pytest_cache",
  ".mypy_cache",
  ".ruff_cache",
  ".hypothesis",
  ".tox",
  ".nox",
  ".eggs",
  ".ipynb_checkpoints",
  ".gradle",
  ".terraform",
  ".next",
  ".nuxt",
  ".svelte-kit",
  ".turbo",
  ".parcel-cache",
  ".angular",
  ".expo",
  ".vite",
  ".dart_tool",
  ".sass-cache",
  ".nyc_output",
  ".cache",
  "elm-stuff",
]);

const SYSTEM_DIRECTORIES = new Set([
  ".git",
  ".hg",
  ".svn",
  ".bzr",
  ".jj",
  ".spotlight-v100",
  ".trashes",
  ".fseventsd",
  ".temporaryitems",
  ".documentrevisions-v100",
  ".appledouble",
  "$recycle.bin",
  "system volume information",
  "lost+found",
]);

const SECRET_DIRECTORIES = new Set([".ssh", ".gnupg"]);

const TEMPORARY_FILES = new Set([
  ".git",
  ".ds_store",
  ".localized",
  "thumbs.db",
  "ehthumbs.db",
  "ehthumbs_vista.db",
  "desktop.ini",
  "icon\r",
]);

const TEMPORARY_FILE_PATTERNS = [
  /^\._/,
  /^~\$/,
  /^~wr[a-z]\d+\.tmp$/i,
  /^\.~lock\..*#$/,
  /^\.fuse_hidden/,
  /^\.nfs[0-9a-f]+$/i,
  /^\.goutputstream-/,
  /\.(?:crdownload|part|partial|opdownload|aria2|!ut)$/i,
  /^\..*\.sw[a-p]$/i,
  OWN_TEMPORARY,
];

/** Folders that hold results only when a matching project lies beside them. */
const RESULT_DIRECTORIES: Array<{ name: RegExp; evidence: RegExp }> = [
  {
    name: /^(?:build|dist|out|\.output)$/i,
    evidence:
      /^(?:package\.json|tsconfig\.json|vite\.config\.\w+|build\.gradle(?:\.kts)?|settings\.gradle(?:\.kts)?|pom\.xml|cmakelists\.txt|meson\.build|pyproject\.toml|setup\.(?:py|cfg)|pubspec\.yaml|cargo\.toml)$/i,
  },
  {
    name: /^target$/i,
    evidence: /^(?:cargo\.toml|pom\.xml|build\.sbt|project\.clj)$/i,
  },
  { name: /^coverage$/i, evidence: /^package\.json$/i },
  {
    name: /^(?:bin|obj)$/i,
    evidence: /\.(?:csproj|fsproj|vbproj|vcxproj)$/i,
  },
  { name: /^vendor$/i, evidence: /^composer\.json$/i },
  { name: /^pods$/i, evidence: /^podfile$/i },
  { name: /^carthage$/i, evidence: /^cartfile$/i },
  { name: /^\.build$/i, evidence: /^package\.swift$/i },
  { name: /^deriveddata$/i, evidence: /\.(?:xcodeproj|xcworkspace)$/i },
  { name: /^cmake-build-/i, evidence: /^cmakelists\.txt$/i },
  { name: /^(?:_build|deps)$/i, evidence: /^mix\.exs$/i },
  { name: /^_build$/i, evidence: /^dune-project$/i },
  {
    name: /^(?:binaries|intermediate|deriveddatacache)$/i,
    evidence: /\.uproject$/i,
  },
  { name: /^library$/i, evidence: /^projectsettings$/i },
];

const SECRET_FILES = new Set([
  ".netrc",
  "_netrc",
  ".pgpass",
  ".pypirc",
  ".htpasswd",
  ".git-credentials",
  ".dockercfg",
  "id_rsa",
  "id_dsa",
  "id_ecdsa",
  "id_ed25519",
  "credentials",
  "credentials.json",
]);

const SECRET_FILE_PATTERNS = [
  /\.(?:p12|pfx|jks|keystore|ppk|kdbx?)$/i,
  /^secrets?\.(?:json|ya?ml|toml)$/i,
  /^client_secret.*\.json$/i,
];

const ENV_FILE = /^\.env(?:\..+)?$/i;
const ENV_TEMPLATE = /\.(?:example|sample|template|dist|defaults?)$/i;

/** Files whose name alone does not tell; `.key` is also a Keynote document. */
const MAYBE_SECRET =
  /(?:\.(?:key|pem|p8)|^\.npmrc|^service[-_]?account.*\.json)$/i;
const SECRET_CONTENT =
  /PRIVATE KEY|_authToken\s*=|_password\s*=|_auth\s*=|"private_key"\s*:/;

export function directoryRule(
  name: string,
  siblings: readonly string[],
): SkipReason | undefined {
  const lower = name.toLowerCase();
  if (SYSTEM_DIRECTORIES.has(lower)) return "temporary";
  if (REBUILDABLE_DIRECTORIES.has(lower)) return "rebuildable";
  // An unfinished Safari download is a folder.
  if (/\.download$/i.test(name)) return "temporary";
  for (const { name: pattern, evidence } of RESULT_DIRECTORIES)
    if (pattern.test(name) && siblings.some((entry) => evidence.test(entry)))
      return "rebuildable";
  if (SECRET_DIRECTORIES.has(lower)) return "secret";
  return undefined;
}

/** Files inside a folder that prove it can be made again. */
export const CACHE_TAG = "CACHEDIR.TAG";
export const CACHE_TAG_CONTENT = "Signature: 8a477f597d28d172789f06886806bc55";
export const PYTHON_ENVIRONMENT = "pyvenv.cfg";

export function fileRule(name: string): SkipReason | "look-inside" | undefined {
  const lower = name.toLowerCase();
  if (
    TEMPORARY_FILES.has(lower) ||
    TEMPORARY_FILE_PATTERNS.some((pattern) => pattern.test(name))
  )
    return "temporary";
  if (/\.py[co]$/i.test(name)) return "rebuildable";
  if (
    SECRET_FILES.has(lower) ||
    SECRET_FILE_PATTERNS.some((pattern) => pattern.test(name)) ||
    (ENV_FILE.test(name) && !ENV_TEMPLATE.test(name))
  )
    return "secret";
  return MAYBE_SECRET.test(name) ? "look-inside" : undefined;
}

export function holdsSecret(beginning: string): boolean {
  return SECRET_CONTENT.test(beginning);
}

/** Git's own folder can run programs, so the cloud may not put files there. */
export function isInsideGit(path: string): boolean {
  return path
    .split("/")
    .some((segment) => /^\.git(?:[. ]*|::.*)$/i.test(segment));
}

/**
 * What stays out of the packaged app's node_modules. Nothing here is loaded
 * while Pine runs; `scripts/verify-package.mjs` checks each package against
 * the same rules, and that the packaged app still loads without the files.
 */

export interface PackageTarget {
  /** Node's `process.platform` of the build: `darwin`, `win32` or `linux`. */
  platform: string;
  /** Node's `process.arch` of the build. */
  arch: string;
}

/**
 * recheck's engines are programs, started with `spawn`. That cannot run a file
 * inside app.asar, nor can Java open one there, so the packaged app always
 * used the JavaScript engine in recheck itself. recheck looks for these
 * packages first and goes on without them.
 */
const RECHECK_ENGINE = /^recheck-(?:jar|(?:macos|linux|windows)-[^/]+)$/;

/** Whether a dependency is left out as a whole. */
export function isOmittedPackage(name: string): boolean {
  return RECHECK_ENGINE.test(name) || name.startsWith("@types/");
}

/** The guides and samples pi ships for people and agents to read. */
const PI_REFERENCE =
  /(?:^|\/)@earendil-works\/pi-coding-agent\/(?:docs|examples)\//;

/** The `pi` command line, bundled apart from the library Pine imports. */
const PI_COMMAND_LINE =
  /(?:^|\/)@earendil-works\/pi-coding-agent\/dist\/bundle\//;

/** `vendor/<helper>/<arch>/…`: the sandbox's Windows and Linux programs. */
const SANDBOX_HELPER =
  /(?:^|\/)@anthropic-ai\/sandbox-runtime\/vendor\/(srt-win|seccomp)\/([^/]+)\/[^/]+$/;

/**
 * Whether a file is only of use to compilers, debuggers, or another platform.
 * `file` is relative to node_modules, with forward slashes.
 */
export function isOmittedFile(file: string, target: PackageTarget): boolean {
  if (PI_REFERENCE.test(file)) return false;
  // Source maps, and TypeScript: declarations and sources. Node refuses to
  // run TypeScript from node_modules, so a package always has the JavaScript.
  if (/\.(?:[cm]?[jt]s|css)\.map$|\.[cm]?ts$|\.tsbuildinfo$/.test(file))
    return true;
  if (PI_COMMAND_LINE.test(file)) return true;
  const helper = SANDBOX_HELPER.exec(file);
  if (helper) {
    const platform = helper[1] === "srt-win" ? "win32" : "linux";
    return platform !== target.platform || helper[2] !== target.arch;
  }
  return false;
}

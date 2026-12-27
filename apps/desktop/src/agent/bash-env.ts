import { execFile, spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { getPowerShellConfig } from "@earendil-works/pi-coding-agent";

const FALLBACK_PATH = "/usr/bin:/bin:/usr/sbin:/sbin";
const LOGIN_PATH_TIMEOUT_MS = 10_000;
const INTERACTIVE_PATH_TIMEOUT_MS = 5_000;
const POWERSHELL_VERSION_TIMEOUT_MS = 5_000;
const PATH_MARKER = "__PINE_PATH__";

let cachedLoginPath: string | null = null;
let loginPathFailed = false;

/** Resolve Bun's standard per-user install without hard-coded separators. */
export function resolveUserBunPath(
  homeDirectory: string = os.homedir(),
  platform: NodeJS.Platform = process.platform,
): string {
  return path.join(
    homeDirectory,
    ".bun",
    "bin",
    platform === "win32" ? "bun.exe" : "bun",
  );
}

/**
 * The PATH the user's terminal has. Many tools add themselves in `.zshrc`,
 * which only an interactive shell reads. Startup files may print text, wait
 * for input or leave programs running, so the PATH is read between markers
 * and whatever is left of the shell is ended.
 */
export function resolveInteractivePath(
  shell: string,
  timeoutMs = INTERACTIVE_PATH_TIMEOUT_MS,
): Promise<string | null> {
  return new Promise((resolve) => {
    let output = "";
    // Its own session: an interactive shell would otherwise take over the
    // terminal Pine may have been started from.
    const child = spawn(
      shell,
      ["-i", "-l", "-c", `printf %s ${PATH_MARKER} "$PATH" ${PATH_MARKER}`],
      { detached: true, stdio: ["ignore", "pipe", "ignore"] },
    );
    let settled = false;
    const settle = (value: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdout.destroy();
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL");
      } catch {
        // Already gone.
      }
      resolve(value);
    };
    const timer = setTimeout(() => settle(null), timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      output += chunk;
      const [, found, rest] = output.split(PATH_MARKER);
      if (rest !== undefined) settle(found.trim() || null);
    });
    child.on("error", () => settle(null));
    child.on("close", () => settle(null));
  });
}

/** `base` first, so what it already finds stays the same. */
export function extendPath(base: string, extra: string | null): string {
  return [...new Set([...base.split(":"), ...(extra?.split(":") ?? [])])]
    .filter(Boolean)
    .join(":");
}

/**
 * Resolve the user's login-shell PATH once and cache it.
 *
 * Electron GUI processes inherit launchd's minimal PATH
 * (`/usr/bin:/bin:/usr/sbin:/sbin`), so tools installed via Homebrew, MacPorts,
 * nvm, or Bun are invisible unless the PATH is resolved from a login shell.
 * Folders only an interactive shell adds come after it.
 * Elsewhere Pine is started from a shell or a service manager whose PATH is
 * already the one the operator configured.
 */
export async function resolveLoginPath(
  platform: NodeJS.Platform = process.platform,
): Promise<string> {
  if (platform !== "darwin") return process.env.PATH || FALLBACK_PATH;
  if (cachedLoginPath) return cachedLoginPath;
  if (loginPathFailed) return FALLBACK_PATH;

  const shell = process.env.SHELL || "/bin/zsh";
  const interactive = resolveInteractivePath(shell);
  const login = await new Promise<string | null>((resolve) => {
    execFile(
      shell,
      ["-l", "-c", "echo $PATH"],
      { timeout: LOGIN_PATH_TIMEOUT_MS },
      (error, stdout) => {
        if (error || !stdout.trim()) resolve(null);
        else resolve(stdout.trim());
      },
    );
  });

  const extra = await interactive;
  if (!login && !extra) {
    loginPathFailed = true;
    return FALLBACK_PATH;
  }
  cachedLoginPath = extendPath(login ?? FALLBACK_PATH, extra);
  return cachedLoginPath;
}

/**
 * Settings that make common tools fail fast instead of waiting for input
 * nobody can give. Agent commands have no terminal, so a credential, SSH host
 * key or confirmation prompt would otherwise hang until a timeout. Homebrew's
 * implicit update is skipped because it often stalls on slow networks.
 */
export function createNonInteractiveEnvironment(
  platform: NodeJS.Platform = process.platform,
): Record<string, string> {
  return {
    GIT_TERMINAL_PROMPT: "0",
    GCM_INTERACTIVE: "never",
    GIT_SSH_COMMAND: "ssh -o BatchMode=yes",
    GIT_PAGER: "cat",
    ...(platform === "win32" ? {} : { PAGER: "cat" }),
    DEBIAN_FRONTEND: "noninteractive",
    PIP_NO_INPUT: "1",
    npm_config_yes: "true",
    HOMEBREW_NO_AUTO_UPDATE: "1",
  };
}

/**
 * Build the environment for Pine's bash tool.
 *
 * Preserve HOME and the login PATH for consistent path resolution. They do not
 * grant sandbox access: private home configs and unshared toolchains may need
 * privileged_bash. Package caches use Pine's temporary directory so ordinary
 * commands do not need read/write access to the user's global caches.
 */
export function createBashEnvironment(
  environment: NodeJS.ProcessEnv | undefined,
  temporaryDirectory: string,
  loginPath: string,
  cwd: string,
): NodeJS.ProcessEnv {
  const source = environment ?? process.env;
  const result: NodeJS.ProcessEnv = {
    HOME: source.HOME ?? path.join(temporaryDirectory, "home"),
    LANG: source.LANG,
    LOGNAME: source.LOGNAME,
    PATH: [path.join(cwd, "node_modules", ".bin"), loginPath]
      .filter(Boolean)
      .join(path.delimiter),
    SHELL: source.SHELL ?? sandboxShell().executable,
    TERM: source.TERM,
    TMPDIR: temporaryDirectory,
    // zsh uses TMPPREFIX for here-docs independently of TMPDIR.
    TMPPREFIX: path.join(temporaryDirectory, "zsh"),
    USER: source.USER,
    // Redirect tool caches into the sandbox-writable temporary directory so
    // package installs work without write access to the real HOME.
    BUN_INSTALL_CACHE_DIR: path.join(temporaryDirectory, "bun-cache"),
    XDG_CACHE_HOME: path.join(temporaryDirectory, "xdg-cache"),
    npm_config_cache: path.join(temporaryDirectory, "npm-cache"),
    ...createNonInteractiveEnvironment(),
  };
  for (const [name, value] of Object.entries(source)) {
    if (name.startsWith("LC_")) result[name] = value;
  }
  return result;
}

/**
 * Native execution inherits the host environment in every approval mode. The
 * non-interactive defaults only fill gaps: a value the user set wins.
 */
export function createNativeBashEnvironment(
  environment: NodeJS.ProcessEnv,
  loginPath: string,
  cwd: string,
): NodeJS.ProcessEnv {
  return {
    ...createNonInteractiveEnvironment(),
    ...environment,
    PATH: [path.join(cwd, "node_modules", ".bin"), loginPath]
      .filter(Boolean)
      .join(path.delimiter),
  };
}

export type SandboxShellKind = "powershell" | "zsh" | "bash";

/**
 * Resolve the trusted host shell used for sandboxed commands. macOS ships zsh
 * but only an outdated bash; Linux distributions ship bash but often no zsh.
 */
export function sandboxShell(platform: NodeJS.Platform = process.platform): {
  executable: string;
  kind: SandboxShellKind;
} {
  if (platform === "win32") {
    return { executable: getPowerShellConfig().shell, kind: "powershell" };
  }
  if (platform === "darwin") return { executable: "/bin/zsh", kind: "zsh" };
  return { executable: "/bin/bash", kind: "bash" };
}

export interface PowerShellProgram {
  /** File name of the program, such as `pwsh.exe`. */
  program: string;
  /** Absent when the program did not report one. */
  version?: string;
}

const powerShellVersions = new Map<string, string>();

/**
 * The PowerShell that both shell tools run on this computer. PowerShell 7 and
 * Windows PowerShell 5.1 accept different syntax, and which one is found
 * depends on what the user installed. Undefined on other systems.
 */
export async function resolvePowerShellProgram(
  platform: NodeJS.Platform = process.platform,
  findExecutable: () => string = () => getPowerShellConfig().shell,
): Promise<PowerShellProgram | undefined> {
  if (platform !== "win32") return undefined;
  let executable: string;
  try {
    executable = findExecutable();
  } catch {
    return undefined;
  }
  const program = path.win32.basename(executable);
  let version = powerShellVersions.get(executable);
  if (!version) {
    version = await readPowerShellVersion(executable);
    if (version) powerShellVersions.set(executable, version);
  }
  return version ? { program, version } : { program };
}

function readPowerShellVersion(
  executable: string,
): Promise<string | undefined> {
  return new Promise((resolve) => {
    execFile(
      executable,
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$PSVersionTable.PSVersion.ToString()",
      ],
      { timeout: POWERSHELL_VERSION_TIMEOUT_MS, windowsHide: true },
      (error, stdout) => {
        const version = stdout.trim();
        resolve(
          !error && /^\d+(?:\.\d+)+(?:-[\w.]+)?$/.test(version)
            ? version
            : undefined,
        );
      },
    );
  });
}

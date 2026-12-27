import {
  getPackageDir,
  type BashOperations,
} from "@earendil-works/pi-coding-agent";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  isWindowsPowerShell,
  PLAIN_POWERSHELL_OUTPUT,
  type SessionPowerShell,
} from "./bash-env";

type CreateLocalShellOperations = (
  shellName: string,
  resolveShellConfig: () => { shell: string; args: string[] },
) => BashOperations;

const POWERSHELL_ARGS = [
  "-NoProfile",
  "-NonInteractive",
  "-ExecutionPolicy",
  "Bypass",
  "-Command",
];
const OUTPUT_PREFIX = `try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}; ${PLAIN_POWERSHELL_OUTPUT}\n`;
// Windows PowerShell 5.1 reports a program that only wrote to a redirected
// stderr as failed. pi corrects the exit code the same way.
const WINDOWS_POWERSHELL_EXIT_SUFFIX =
  '\n;\nif ($?) { exit 0 }\nif (($LASTEXITCODE -eq 0) -and ("$($Error[0].FullyQualifiedErrorId)" -like "NativeCommandError*")) { exit 0 }\nexit 1';

/** pi's executor for any shell, which its package does not export. */
export async function loadLocalShellOperations(): Promise<CreateLocalShellOperations> {
  const file = path.join(getPackageDir(), "dist", "core", "tools", "bash.js");
  const module = (await import(
    /* @vite-ignore */ pathToFileURL(file).href
  )) as { createLocalShellOperations?: CreateLocalShellOperations };
  if (!module.createLocalShellOperations)
    throw new Error("pi no longer has createLocalShellOperations.");
  return module.createLocalShellOperations;
}

/**
 * pi's `createLocalPowerShellOperations` looks for a PowerShell of its own at
 * the first command. This one runs the session's, which the model was told
 * about, and otherwise treats commands the same.
 */
export async function createNativePowerShellOperations(
  powerShell: SessionPowerShell,
  load: () => Promise<CreateLocalShellOperations> = loadLocalShellOperations,
): Promise<BashOperations> {
  const createOperations = await load();
  return {
    exec: async (command, cwd, options) => {
      const shell = powerShell.executable();
      // A final backtick would continue the last line into the suffix.
      const suffix =
        isWindowsPowerShell(shell) && !command.endsWith("`")
          ? WINDOWS_POWERSHELL_EXIT_SUFFIX
          : "";
      const env = options.env ?? process.env;
      return await createOperations("PowerShell", () => ({
        shell,
        args: POWERSHELL_ARGS,
      })).exec(`${OUTPUT_PREFIX}${command}${suffix}`, cwd, {
        ...options,
        env: {
          ...env,
          POWERSHELL_TELEMETRY_OPTOUT: env.POWERSHELL_TELEMETRY_OPTOUT ?? "1",
        },
      });
    },
  };
}

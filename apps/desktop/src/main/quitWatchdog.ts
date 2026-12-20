import { spawn } from "node:child_process";
import processTreeSource from "./processTree.mjs?raw";
import watchdogSource from "./quitWatchdogProcess.mjs?raw";

/**
 * Makes sure Pine is gone after `timeoutMs`, whatever happens. A native
 * library can block Pine's main thread for good while it exits, where no timer
 * of Pine's runs any more; the stuck process would keep its window on screen
 * and the single-instance lock, so Pine could not be opened again either. Only
 * another process can end it then.
 */
export function watchQuit(timeoutMs: number): void {
  try {
    const watchdog = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `${processTreeSource}\n${watchdogSource}`,
        String(process.pid),
        String(timeoutMs),
      ],
      {
        detached: true,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
        stdio: ["pipe", "ignore", "ignore"],
        windowsHide: true,
      },
    );
    watchdog.on("error", (error) =>
      console.error("Could not watch over quitting.", error),
    );
    watchdog.stdin.on("error", () => undefined);
    watchdog.unref();
  } catch (error) {
    console.error("Could not watch over quitting.", error);
  }
}

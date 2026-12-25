import { spawn } from "node:child_process";
import type { ApplyDeltaRequest } from "./updateDelta";

/** Far beyond the seconds it takes; only a process that hangs reaches it. */
const TIMEOUT_MS = 15 * 60_000;

/** Runs `src/updateWorker.ts`, built to `script`, on one patch. */
export function applyDeltaInWorker(
  script: string,
  request: ApplyDeltaRequest,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const worker = spawn(process.execPath, [script], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
      stdio: ["ignore", "ignore", "ignore", "ipc"],
      windowsHide: true,
    });
    let answer: { error?: string } | undefined;
    const timer = setTimeout(() => worker.kill("SIGKILL"), TIMEOUT_MS);
    worker.once("message", (message: { error?: string }) => {
      answer = message;
    });
    worker.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    worker.once("exit", (code, signal) => {
      clearTimeout(timer);
      if (!answer)
        reject(new Error(`The update patch process ended: ${signal ?? code}`));
      else if (answer.error) reject(new Error(answer.error));
      else resolve();
    });
    worker.send(request, (error) => {
      if (error) worker.kill("SIGKILL");
    });
  });
}

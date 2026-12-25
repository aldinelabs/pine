import { applyDelta, type ApplyDeltaRequest } from "./main/updateDelta";

/*
 * Builds an update from its patch in a process of its own: it needs hundreds
 * of megabytes for a few seconds, and running out of memory there leaves Pine
 * unharmed. Pine starts it as plain Node (see main/updateWorker.ts).
 */

// Electron would otherwise show app.asar as a folder instead of a file.
(process as NodeJS.Process & { noAsar?: boolean }).noAsar = true;

// Pine is gone; nobody waits for the result.
process.on("disconnect", () => process.exit(1));

process.once("message", (request: ApplyDeltaRequest) => {
  let answer: { error?: string } = {};
  try {
    applyDelta(request);
  } catch (error) {
    answer = { error: error instanceof Error ? error.message : String(error) };
  }
  process.send?.(answer, () => process.exit(0));
});

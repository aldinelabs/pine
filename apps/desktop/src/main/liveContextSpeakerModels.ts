import { rm, rmdir } from "node:fs/promises";
import path from "node:path";

/**
 * Earlier versions downloaded models that told speakers apart into
 * `<userData>/models/live-context-speakers`; nothing reads them any more.
 * Best effort: a failure leaves it for the next start.
 */
export async function removeDownloadedSpeakerModels(
  userData: string,
): Promise<void> {
  const models = path.join(userData, "models");
  try {
    await rm(path.join(models, "live-context-speakers"), {
      recursive: true,
      force: true,
    });
    // Only if nothing else lives there.
    await rmdir(models).catch(() => undefined);
  } catch (error) {
    console.warn("Could not remove the old speaker models.", error);
  }
}

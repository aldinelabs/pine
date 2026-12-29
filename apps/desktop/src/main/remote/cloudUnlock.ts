import { z } from "zod";
import {
  GET_SYNC_PRIVACY_CHANNEL,
  REQUEST_SYNC_UNLOCK_CHANNEL,
  type SyncResult,
} from "../../shared/accountSyncApi";
import { PINE_CLOUD_ID } from "../../shared/pineCloud";
import type { SessionMovePorts } from "../sessionMove/ports";
import type { AccountSync } from "../sync/accountSync";
import type { PineCloud } from "./pineCloud";

/** The machine looks for the answer every few seconds. */
const OPENED_TIMEOUT_MS = 20_000;

const askedSchema = z.object({ ok: z.boolean() });
const privacySchema = z.object({
  waiting: z.object({ id: z.string(), code: z.string() }).optional(),
});

export interface CloudUnlockParts {
  cloud: PineCloud;
  invoke: SessionMovePorts["invoke"];
  sync: Pick<AccountSync, "status" | "answerUnlock">;
  openedTimeoutMs?: number;
}

/**
 * Lets Pine Cloud open the account's private key. It asks as a new device
 * does, and this device answers with the code it gives, so nobody has to copy
 * one: `answerUnlock` finds out by itself if the code is not for the request.
 */
export async function unlockCloud({
  cloud,
  invoke,
  sync,
  openedTimeoutMs = OPENED_TIMEOUT_MS,
}: CloudUnlockParts): Promise<SyncResult> {
  const { isLocked, untrustedKey } = sync.status();
  if (untrustedKey) return { ok: false, problem: "key-untrusted" };
  // Before a machine starts for nothing.
  if (isLocked) return { ok: false, problem: "locked" };
  let waiting: { id: string; code: string } | undefined;
  try {
    const asked = askedSchema.parse(
      await invoke(PINE_CLOUD_ID, REQUEST_SYNC_UNLOCK_CHANNEL, undefined),
    );
    if (asked.ok)
      waiting = privacySchema.parse(
        await invoke(PINE_CLOUD_ID, GET_SYNC_PRIVACY_CHANNEL, undefined),
      ).waiting;
  } catch {
    return { ok: false, problem: "offline" };
  }
  if (!waiting) return { ok: false, problem: "failed" };
  const answered = await sync.answerUnlock(waiting);
  // Nobody typed the code, so a wrong one is no slip of a finger.
  if (!answered.ok)
    return answered.problem === "wrong-code"
      ? { ok: false, problem: "failed" }
      : answered;
  await opened(cloud, openedTimeoutMs);
  return { ok: true };
}

/** Until it says so itself, it would still be offered to be let in. */
function opened(cloud: PineCloud, timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    const look = () => {
      if (cloud.view?.isLocked) return;
      clearTimeout(timer);
      stop();
      resolve();
    };
    const timer = setTimeout(() => {
      stop();
      resolve();
    }, timeoutMs);
    const stop = cloud.subscribe(look);
    look();
  });
}

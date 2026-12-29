import type { AccountDeviceView } from "../../shared/accountSync";
import { DeviceAnswerError, type MoveWorkspace } from "./ports";

/** Why another device did not answer; Pine Cloud says so by the status. */
export function problemOfAnswer(
  error: unknown,
): "offline" | "used-up" | "not-started" {
  if (!(error instanceof DeviceAnswerError)) return "offline";
  if (error.status === 402) return "used-up";
  return error.status === 503 ? "not-started" : "offline";
}

/** What keeps Pine Cloud from working on a project, as far as is known. */
export function cloudProblemOf(
  { cloud }: Pick<AccountDeviceView, "cloud">,
  /** Undefined for a project that is not synced, which needs no key. */
  workspace: MoveWorkspace | undefined,
): "used-up" | "locked" | undefined {
  if (cloud?.state === "empty") return "used-up";
  return cloud?.isLocked && workspace ? "locked" : undefined;
}

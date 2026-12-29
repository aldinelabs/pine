import type { StorageUsage } from "@pine/account-sync";
import type {
  ProjectSyncStatus,
  SyncIndicator,
} from "../../shared/accountSync";
import { isSyncProblem } from "../../shared/accountSyncApi";

export interface IndicatorInput {
  /** Whether anything syncs on this device; if not, there is nothing to say. */
  isOn: boolean;
  isLocked: boolean;
  /** The person has to say whether a changed account key is right. */
  isUntrusted: boolean;
  /** Work has gone on long enough to be worth a line. */
  isBusy: boolean;
  hasSettingsProblem: boolean;
  needsSettingsChoice: boolean;
  usage?: StorageUsage;
  projects: readonly ProjectSyncStatus[];
}

const isWorking = ({ phase }: ProjectSyncStatus) =>
  phase === "scanning" || phase === "syncing";

/**
 * The one thing the sidebar says: a conflict before an error, a full cloud,
 * a locked key, a choice of settings and work in progress. Being offline is not a problem.
 */
export function syncIndicator(input: IndicatorInput): SyncIndicator {
  const { projects } = input;
  if (!input.isOn)
    return { kind: input.needsSettingsChoice ? "settings" : "quiet" };
  // Nothing else goes on until this is settled.
  if (input.isUntrusted) return { kind: "error", message: "key-untrusted" };
  const conflicted = projects.find(({ conflicts }) => conflicts > 0);
  if (conflicted)
    return {
      kind: "conflict",
      count: projects.reduce((sum, { conflicts }) => sum + conflicts, 0),
      projectId: conflicted.projectId,
    };
  const failed = projects.find(
    ({ phase }) => phase === "error" || phase === "paused",
  );
  if (failed)
    return {
      kind: "error",
      message: isSyncProblem(failed.message) ? failed.message : "failed",
      projectId: failed.projectId,
    };
  if (input.hasSettingsProblem) return { kind: "error", message: "failed" };
  const full = projects.some(({ phase }) => phase === "full");
  if (full)
    return { kind: "full", usage: input.usage ?? { bytes: 0, limit: 0 } };
  if (input.isLocked) return { kind: "locked" };
  if (input.needsSettingsChoice) return { kind: "settings" };
  if (!input.isBusy) return { kind: "quiet" };
  const working = projects.filter(isWorking);
  const total = working.reduce((sum, { bytesTotal }) => sum + bytesTotal, 0);
  const done = working.reduce((sum, { bytesDone }) => sum + bytesDone, 0);
  return {
    kind: "syncing",
    ...(total > 0
      ? { percent: Math.min(100, Math.floor((done / total) * 100)) }
      : {}),
    ...(working.length === 1 ? { projectId: working[0].projectId } : {}),
  };
}

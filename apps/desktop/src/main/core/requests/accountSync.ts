import { z } from "zod";
import path from "node:path";
import type { AccountSyncStatus } from "../../../shared/accountSync";
import {
  ADD_CLOUD_WORKSPACE_CHANNEL,
  ANSWER_SYNC_UNLOCK_CHANNEL,
  CHOOSE_WORKSPACE_SYNC_CHANNEL,
  CONFIRM_SYNC_DELETIONS_CHANNEL,
  DELETE_CLOUD_WORKSPACE_CHANNEL,
  GET_ACCOUNT_SYNC_CHANNEL,
  GET_SYNC_PRIVACY_CHANNEL,
  GET_WORKSPACE_SYNC_FILES_CHANNEL,
  LIST_CLOUD_WORKSPACES_CHANNEL,
  MAKE_SYNC_PRIVATE_CHANNEL,
  MERGE_SYNC_CONFLICT_CHANNEL,
  NEW_RECOVERY_CODE_CHANNEL,
  OPEN_SYNC_PASSKEY_CHANNEL,
  PREVIEW_WORKSPACE_SYNC_CHANNEL,
  REFRESH_ACCOUNT_SYNC_CHANNEL,
  REMOVE_SYNC_DEVICE_CHANNEL,
  REMOVE_SYNC_LOCK_CHANNEL,
  REQUEST_SYNC_UNLOCK_CHANNEL,
  RESOLVE_SYNC_CONFLICT_CHANNEL,
  SET_SETTINGS_SYNC_CHANNEL,
  START_WORKSPACE_SYNC_CHANNEL,
  STOP_WORKSPACE_SYNC_CHANNEL,
  TRUST_SYNC_KEY_CHANNEL,
  UNLOCK_SYNC_CHANNEL,
  type SyncResult,
} from "../../../shared/accountSyncApi";
import type { AccountSync } from "../../sync/accountSync";
import type { PineCore } from "../pineCore";
import { startBackgroundSession } from "./sessions";

const Id = z.string().min(1).max(200);
const WorkspacePath = z.string().min(1).max(8_192);
const Choice = z.enum(["always", "never"]);
const Code = z.string().max(200);

const SettingsRequest = z.object({
  enabled: z.boolean(),
  keep: z.enum(["account", "device"]).optional(),
});
const StartRequest = z.object({
  projectId: z.uuid(),
  choices: z.record(WorkspacePath, Choice),
});
const StopRequest = z.object({
  projectId: z.uuid(),
  deleteCloud: z.boolean(),
});
const AddRequest = z.object({
  workspaceId: Id,
  parentPath: z
    .string()
    .min(1)
    .max(4_096)
    .refine((value) => path.isAbsolute(value))
    .optional(),
});
const ChooseRequest = z.object({
  projectId: z.uuid(),
  path: WorkspacePath,
  choice: Choice.nullable(),
});
const ResolveRequest = z.object({
  projectId: z.uuid(),
  conflictId: Id,
  keep: z.enum(["this", "other", "both"]),
});
const MergeRequest = z.object({
  projectId: z.uuid(),
  conflictId: Id,
  approvalMode: z.enum(["let-me-review", "auto-approve", "autonomous", "YOLO"]),
  locale: z.enum(["en-US", "zh-CN"]),
});
const DeletionsRequest = z.object({ projectId: z.uuid(), allow: z.boolean() });
const RemoveDeviceRequest = z.object({ lockId: Id, typed: Code });
const UntrustedReason = z.enum(["missing", "exposed"]);
const PasskeyPurpose = z.enum(["add", "unlock"]);
const AnswerRequest = z.object({ id: Id, code: Code.nullable() });

const UNAVAILABLE: AccountSyncStatus = {
  isAvailable: false,
  scope: { settings: false, projects: false },
  settingsEnabled: false,
  isLocked: false,
  projects: [],
  indicator: { kind: "quiet" },
};

/** The first message of a conversation that merges two versions of a file. */
function mergeMessage(files: {
  file: string;
  copy: string;
  device?: string;
}): string {
  // Names come from another device, so they are quoted as data.
  return [
    "Two devices changed the same file, and Pine could not merge the changes on its own.",
    "",
    `Version on this device: ${JSON.stringify(files.file)}`,
    `Version from ${files.device ? JSON.stringify(files.device) : "the other device"}: ${JSON.stringify(files.copy)}`,
    "",
    "Compare both versions and write one that keeps the intent of both sets of changes to the first path.",
    "Where the two contradict each other and the files do not show which one is right, ask me.",
    "Once the first file is complete, delete the second one: Pine takes its absence as the sign that the conflict is settled.",
  ].join("\n");
}

export function registerAccountSyncRequests(core: PineCore): void {
  const sync = (): AccountSync => {
    if (!core.accountSync) throw new Error("This Pine has no account sync.");
    return core.accountSync;
  };

  core.handle(
    GET_ACCOUNT_SYNC_CHANNEL,
    (): AccountSyncStatus => core.accountSync?.status() ?? UNAVAILABLE,
  );
  core.handle(
    REFRESH_ACCOUNT_SYNC_CHANNEL,
    async (): Promise<AccountSyncStatus> => {
      // Also asked after a change of plan, which may open Pine Cloud.
      void core.deviceLinks?.cloud?.recheck();
      return core.accountSync?.refresh() ?? UNAVAILABLE;
    },
  );
  core.handle(SET_SETTINGS_SYNC_CHANNEL, async (_context, request: unknown) =>
    sync().setSettings(SettingsRequest.parse(request)),
  );
  core.handle(LIST_CLOUD_WORKSPACES_CHANNEL, async () =>
    sync().cloudWorkspaces(),
  );
  core.handle(
    PREVIEW_WORKSPACE_SYNC_CHANNEL,
    async (_context, projectId: unknown) =>
      sync().preview(z.uuid().parse(projectId)),
  );
  core.handle(
    START_WORKSPACE_SYNC_CHANNEL,
    async (_context, request: unknown) =>
      sync().startProject(StartRequest.parse(request)),
  );
  core.handle(STOP_WORKSPACE_SYNC_CHANNEL, async (_context, request: unknown) =>
    sync().stopProject(StopRequest.parse(request)),
  );
  core.handle(ADD_CLOUD_WORKSPACE_CHANNEL, async (_context, request: unknown) =>
    sync().addWorkspace(AddRequest.parse(request)),
  );
  core.handle(
    DELETE_CLOUD_WORKSPACE_CHANNEL,
    async (_context, workspaceId: unknown) =>
      sync().deleteWorkspace(Id.parse(workspaceId)),
  );
  core.handle(
    GET_WORKSPACE_SYNC_FILES_CHANNEL,
    async (_context, projectId: unknown) =>
      sync().files(z.uuid().parse(projectId)),
  );
  core.handle(
    CHOOSE_WORKSPACE_SYNC_CHANNEL,
    async (_context, request: unknown) =>
      sync().choose(ChooseRequest.parse(request)),
  );
  core.handle(
    RESOLVE_SYNC_CONFLICT_CHANNEL,
    async (_context, request: unknown) =>
      sync().resolve(ResolveRequest.parse(request)),
  );
  core.handle(
    MERGE_SYNC_CONFLICT_CHANNEL,
    async (
      context,
      request: unknown,
    ): Promise<SyncResult<{ sessionId: string }>> => {
      const { projectId, conflictId, approvalMode, locale } =
        MergeRequest.parse(request);
      const files = await sync().mergePaths(projectId, conflictId);
      if (!files) return { ok: false, problem: "failed" };
      const { session } = await startBackgroundSession(core, {
        ownerId: context.clientId,
        project: await core.repository.get(projectId),
        message: mergeMessage(files),
        approvalMode,
        locale,
      });
      return { ok: true, sessionId: session.id };
    },
  );
  core.handle(
    CONFIRM_SYNC_DELETIONS_CHANNEL,
    async (_context, request: unknown) =>
      sync().confirmDeletions(DeletionsRequest.parse(request)),
  );

  core.handle(GET_SYNC_PRIVACY_CHANNEL, async () => sync().privacy());
  core.handle(NEW_RECOVERY_CODE_CHANNEL, () => sync().newRecoveryCode());
  core.handle(MAKE_SYNC_PRIVATE_CHANNEL, async (_context, typed: unknown) =>
    sync().makePrivate(Code.parse(typed)),
  );
  core.handle(UNLOCK_SYNC_CHANNEL, async (_context, code: unknown) =>
    sync().unlock(Code.parse(code)),
  );
  core.handle(REQUEST_SYNC_UNLOCK_CHANNEL, async () => sync().requestUnlock());
  core.handle(ANSWER_SYNC_UNLOCK_CHANNEL, async (_context, request: unknown) =>
    sync().answerUnlock(AnswerRequest.parse(request)),
  );
  core.handle(OPEN_SYNC_PASSKEY_CHANNEL, async (_context, purpose: unknown) =>
    sync().openPasskeyPage(PasskeyPurpose.parse(purpose)),
  );
  core.handle(REMOVE_SYNC_LOCK_CHANNEL, async (_context, id: unknown) =>
    sync().removeLock(Id.parse(id)),
  );
  core.handle(REMOVE_SYNC_DEVICE_CHANNEL, async (_context, request: unknown) =>
    sync().removeDevice(RemoveDeviceRequest.parse(request)),
  );
  core.handle(TRUST_SYNC_KEY_CHANNEL, async (_context, reason: unknown) =>
    sync().trustKey(UntrustedReason.parse(reason)),
  );
}

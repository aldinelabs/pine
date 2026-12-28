import { z } from "zod";
import type {
  AccountKeyState,
  CloudWorkspace,
  CommitResult,
  SettingsState,
  StorageUsage,
  SyncEvent,
  UnlockRequest,
  WorkspaceChanges,
} from "./types";

/** What the service may answer. Unknown fields are dropped, not refused. */
const count = z.number().int().nonnegative();
const chunkId = z.string().regex(/^[A-Za-z0-9_-]{1,255}$/);

const keyLock = z.object({
  id: z.string().min(1),
  kind: z.enum(["device", "passkey", "recovery"]),
  name: z.string(),
  data: z.string(),
  createdAt: count,
});

export const accountKeyState: z.ZodType<AccountKeyState> = z
  .object({
    keyId: z.string().min(1),
    mode: z.enum(["managed", "private"]),
    key: z.string().optional(),
    locks: z.array(keyLock),
  })
  .refine(({ mode, key }) => (mode === "managed") === (key !== undefined));

export const unlockRequests: z.ZodType<{ requests: UnlockRequest[] }> =
  z.object({
    requests: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        publicKey: z.string(),
        createdAt: count,
      }),
    ),
  });

export const unlockAnswer = z.object({ sealedKey: z.string().nullable() });

export const settingsState: z.ZodType<SettingsState> = z.object({
  revision: count,
  items: z.record(
    z.string(),
    z.object({
      value: z.string().nullable(),
      changedAt: count,
      deviceId: z.string(),
      keyId: z.string().min(1),
    }),
  ),
});

export const cloudWorkspace: z.ZodType<CloudWorkspace> = z.object({
  id: z.string().min(1),
  keyId: z.string().min(1),
  info: z.string(),
  head: count,
  bytes: count,
  createdAt: count,
  updatedAt: count,
});

export const workspaceList = z.object({ workspaces: z.array(cloudWorkspace) });

export const workspaceChanges: z.ZodType<WorkspaceChanges> = z.object({
  head: count,
  isComplete: z.boolean(),
  changes: z.array(
    z
      .object({
        key: z.string().min(1),
        file: z
          .object({
            key: z.string().min(1),
            meta: z.string(),
            chunks: z.array(chunkId),
          })
          .nullable(),
      })
      .refine(({ key, file }) => !file || file.key === key),
  ),
});

export const commitResult: z.ZodType<CommitResult> = z.discriminatedUnion(
  "kind",
  [
    z.object({ kind: z.literal("committed"), head: count }),
    z.object({ kind: z.literal("behind"), head: count }),
    z.object({ kind: z.literal("missing-chunks"), chunks: z.array(chunkId) }),
    z.object({ kind: z.literal("full"), bytes: count, limit: count }),
  ],
);

export const chunkList = z.object({ chunks: z.array(chunkId) });

export const storageUsage: z.ZodType<StorageUsage> = z.object({
  bytes: count,
  limit: count,
});

export const syncEvent: z.ZodType<SyncEvent> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("settings"), revision: count }),
  z.object({
    type: z.literal("workspace"),
    id: z.string().min(1),
    head: count,
  }),
  z.object({ type: z.literal("workspaces") }),
  z.object({ type: z.literal("keys") }),
]);

export const serviceError = z.object({
  error: z.object({ code: z.string().regex(/^[a-z][a-z_-]{0,63}$/) }),
});

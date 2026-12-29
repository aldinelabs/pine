import { randomUUID } from "node:crypto";
import type { AccountCipher, SyncService } from "@pine/account-sync";
import type { AccountDeviceView } from "../../shared/accountSync";
import type { PineProject } from "../../shared/projects";
import { decodeWebJson, encodeWebJson } from "../../shared/webControl";
import type { DeviceLinkState } from "../remote/deviceLink";
import type { DeviceLinks, DeviceUse } from "../remote/deviceLinks";
import type { AccountSync, ProjectWorkspace } from "../sync/accountSync";

/** Asking again soon should not have to find the way to a device anew. */
const KEEP_CONNECTED_MS = 60_000;
/** A round that cannot run right now, such as while the key is replaced. */
const BUSY_RETRY_MS = 2_000;
const BUSY_ATTEMPTS = 10;

/** A project as the workspace it is in the cloud. */
export interface MoveWorkspace {
  id: string;
  /** The folders on this device by the id they have in the workspace. */
  folders: Array<{ id: string; path: string }>;
  /** False while its files are not up to date, such as offline or paused. */
  isSynced: boolean;
  /** Nothing goes to the cloud until the person confirmed the account's key. */
  isKeyUntrusted?: boolean;
}

/** File sync did not finish. */
export class FilesNotSyncedError extends Error {
  constructor(readonly problem: string) {
    super(`The project's files are not in sync: ${problem}.`);
  }
}

/** The other device's Pine did not do what it was asked. */
export class DeviceAnswerError extends Error {
  constructor(readonly status: number) {
    super(`The other device answered ${status}.`);
  }
}

/** What moving conversations needs from the account, its devices and sync. */
export interface SessionMovePorts {
  /** Undefined while nobody is signed in, or while they cannot be listed. */
  devices(): Promise<AccountDeviceView[] | undefined>;
  /**
   * Calls a request channel of another device's Pine, like a browser does.
   * Pine Cloud wakes for it, so ask it only for something a person did.
   */
  invoke(deviceId: string, channel: string, request: unknown): Promise<unknown>;
  /** Whether projects can sync at all; without it nothing can move. */
  hasSync(): boolean;
  /** Undefined for a project that is not a cloud workspace. */
  workspace(projectId: string): Promise<MoveWorkspace | undefined>;
  /**
   * Whether a project without a workspace has none because sync was turned
   * off here, and not because nobody is signed in or Pine just started.
   */
  isOff?(projectId: string): boolean;
  /**
   * One full round of file sync; rejects with a `FilesNotSyncedError` when it
   * did not finish. Files in conflict count as synced: both versions are.
   */
  syncNow(projectId: string): Promise<void>;
  /**
   * The cloud side of a project. Undefined while signed out or while the
   * account key cannot be used.
   */
  cloud(
    projectId: string,
  ): Promise<
    | { service: SyncService; cipher: AccountCipher; deviceId: string }
    | undefined
  >;
  /** A workspace changed in the cloud; without an id, anything may have. */
  onChange(listener: (workspaceId?: string) => void): () => void;
  /**
   * Where workspaces count as being here before their files are: whether
   * this one does, and its project, which is made for it if need be.
   */
  hasWorkspace?(workspaceId: string): Promise<boolean>;
  openWorkspace?(workspaceId: string): Promise<string | undefined>;
  /** Makes projects for workspaces with a conversation on its way here. */
  openArrivals?(workspaceId?: string): Promise<string[]>;
}

export interface SessionMoveParts {
  links: Pick<DeviceLinks, "devices" | "paired" | "connect" | "disconnect">;
  ownId(): Promise<string>;
  /** Looked up each time: it is there only once Pine has started. */
  sync: () =>
    | Pick<
        AccountSync,
        | "status"
        | "projectWorkspace"
        | "isProjectOff"
        | "syncProject"
        | "subscribe"
      >
    | undefined;
  project(projectId: string): Promise<PineProject>;
  busyRetryMs?: number;
}

/** The one place where moving conversations meets the other parts of Pine. */
export function createSessionMovePorts(
  parts: SessionMoveParts,
): SessionMovePorts {
  const { links, sync } = parts;
  const calls = new DeviceCalls(links);
  return {
    async devices() {
      const result = await links.devices();
      if (result.status !== "ready") return undefined;
      // Only the way from here to there counts, not that it was let in here.
      const paired = new Set(links.paired().map(({ id }) => id));
      return result.devices.map((device) => ({
        ...device,
        isPaired: paired.has(device.id),
      }));
    },
    invoke: (deviceId, channel, request) =>
      calls.invoke(deviceId, channel, request),
    hasSync: () => sync()?.status().isAvailable === true,
    async workspace(projectId) {
      const accountSync = sync();
      const found = accountSync?.projectWorkspace(projectId);
      if (!accountSync || !found) return undefined;
      const { folders } = await parts.project(projectId);
      return {
        id: found.workspaceId,
        folders: folders.map(({ id, path }) => ({ id, path })),
        isSynced: isSynced(found),
        ...(accountSync.status().untrustedKey ? { isKeyUntrusted: true } : {}),
      };
    },
    isOff: (projectId) => sync()?.isProjectOff(projectId) ?? false,
    async syncNow(projectId) {
      for (let attempt = 1; ; attempt += 1) {
        const result = await sync()?.syncProject(projectId);
        if (result?.ok) return;
        const problem = result?.problem ?? "off";
        if (problem !== "busy" || attempt >= BUSY_ATTEMPTS)
          throw new FilesNotSyncedError(problem);
        await new Promise((resolve) =>
          setTimeout(resolve, parts.busyRetryMs ?? BUSY_RETRY_MS),
        );
      }
    },
    async cloud(projectId) {
      const deviceId = await parts.ownId();
      // Read last: the workspace and its key can be replaced at any time.
      const found = sync()?.projectWorkspace(projectId);
      return found?.cipher
        ? { service: found.service, cipher: found.cipher, deviceId }
        : undefined;
    },
    onChange: (listener) => followSync(sync, listener),
  };
}

/** A round that runs by itself says nothing against moving. */
function isSynced({ cipher, status }: ProjectWorkspace): boolean {
  if (!cipher) return false;
  return (
    status.phase === "idle" ||
    (status.lastSyncedAt !== undefined &&
      (status.phase === "scanning" || status.phase === "syncing"))
  );
}

/**
 * Tells of changes in the cloud, and of workspaces that can be used anew.
 * `account` also lets it hear of workspaces that are not here.
 */
export function followSync(
  sync: SessionMoveParts["sync"],
  listener: (workspaceId?: string) => void,
  account?: () => { service: SyncService; cipher: AccountCipher } | undefined,
): () => void {
  let known = "";
  let stopListening: (() => void) | undefined;
  const look = () => {
    const accountSync = sync();
    const usable = (accountSync?.status().projects ?? []).flatMap(
      ({ projectId }) => {
        const found = accountSync?.projectWorkspace(projectId);
        return found?.cipher ? [{ projectId, ...found }] : [];
      },
    );
    const whole = account?.();
    const now = [
      ...usable.map(
        ({ projectId, workspaceId, cipher }) =>
          `${projectId}/${workspaceId}/${cipher?.keyId}`,
      ),
      ...(whole ? [whole.cipher.keyId] : []),
    ]
      .sort()
      .join("\n");
    if (now === known) return;
    known = now;
    // Anew each time, so it never goes on in the account from before.
    stopListening?.();
    const service = whole?.service ?? usable[0]?.service;
    stopListening = service?.listen((event) => {
      if (event.type === "workspace") listener(event.id);
    });
    if (now) listener();
  };
  look();
  // Conversations are followed after sync was made, or there is none at all.
  const unsubscribe = sync()?.subscribe(look);
  return () => {
    unsubscribe?.();
    stopListening?.();
  };
}

interface Call {
  use: DeviceUse;
  running: number;
  waiting: Set<(state: DeviceLinkState) => void>;
  timer?: ReturnType<typeof setTimeout>;
}

/** Asks other devices over the connection their conversations use. */
class DeviceCalls {
  private readonly calls = new Map<string, Call>();
  private readonly client = `session-moves-${randomUUID()}`;

  constructor(private readonly links: SessionMoveParts["links"]) {}

  async invoke(
    deviceId: string,
    channel: string,
    request: unknown,
  ): Promise<unknown> {
    const call = this.open(deviceId);
    clearTimeout(call.timer);
    call.running += 1;
    try {
      await this.connected(call);
      const response = await call.use.handle(
        new Request("https://device.invalid/api/rpc", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: encodeWebJson({
            channel,
            request,
            id: randomUUID(),
            client: this.client,
          }),
        }),
        { wakes: true },
      );
      const body = await response.text();
      if (!response.ok) throw new DeviceAnswerError(response.status);
      return (decodeWebJson(body) as { result?: unknown }).result;
    } finally {
      call.running -= 1;
      if (call.running === 0) {
        call.timer = setTimeout(() => {
          this.calls.delete(deviceId);
          this.links.disconnect(call.use);
        }, KEEP_CONNECTED_MS);
        call.timer.unref?.();
      }
    }
  }

  private open(deviceId: string): Call {
    const known = this.calls.get(deviceId);
    if (known) return known;
    const waiting: Call["waiting"] = new Set();
    // Nobody is asked there to let this device in: a person has to want that.
    const use = this.links.connect(
      deviceId,
      (state) => {
        for (const tell of [...waiting]) tell(state);
      },
      { isWanted: false },
    );
    const call: Call = { use, running: 0, waiting };
    this.calls.set(deviceId, call);
    return call;
  }

  private connected({ use, waiting }: Call): Promise<void> {
    return new Promise((resolve, reject) => {
      const tell = ({ state }: DeviceLinkState) => {
        if (state === "connecting" || state === "confirming") return;
        waiting.delete(tell);
        // Requests wait by themselves for a connection that comes back.
        if (state === "failed")
          reject(new Error("The other device cannot be reached."));
        else resolve();
      };
      waiting.add(tell);
      if (use.state.state === "failed") use.connect();
      tell(use.state);
    });
  }
}

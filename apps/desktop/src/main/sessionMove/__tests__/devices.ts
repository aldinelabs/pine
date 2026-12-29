import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  TestSyncServer,
  createTestCipher,
} from "../../../../../../packages/workspace-sync/src/__tests__/memorySync";
import type { CloudStatus } from "../../../shared/pineCloud";
import type { PineProject } from "../../../shared/projects";
import { projectSessionDirectory } from "../../../shared/sessionPaths";
import {
  BRING_SESSION_CHANNEL,
  CHECK_MOVES_CHANNEL,
  HAS_WORKSPACE_CHANNEL,
  LIST_ENVIRONMENTS_CHANNEL,
  LOCATE_WORKSPACE_CHANNEL,
  MOVE_SESSION_CHANNEL,
  SYNC_FOR_MOVE_CHANNEL,
  RECEIVE_DRAFT_CHANNEL,
  RECEIVE_DRAFT_FILE_CHANNEL,
  type SessionMovesChange,
} from "../../../shared/sessionMoves";
import type { ProjectDataPaths } from "../../projects/projectRepository";
import { DeviceOpenings, DraftFileSchema, DraftSchema } from "../openings";
import { FilesNotSyncedError, type SessionMovePorts } from "../ports";
import { SessionMoves, type SessionMoveHost } from "../sessionMoves";
import { findSessionFiles } from "../sessionPackage";

export const PROJECT = "11111111-1111-4111-8111-111111111111";
export const ROOT = "22222222-2222-4222-8222-222222222222";
export const CHILD = "33333333-3333-4333-8333-333333333333";
export const WORKSPACE = "workspace";

/** A Pine on one device, with its own folders and a shared cloud. */
export class TestDevice {
  readonly folder: string;
  readonly dataPaths: ProjectDataPaths;
  moves!: SessionMoves;
  openings!: DeviceOpenings;
  isOnline = true;
  /** Set before `start`, or with `setSync`. */
  syncs = false;
  isSynced = true;
  hasWorkspace = true;
  canSync = true;
  canSyncAtAll = true;
  isKeyUntrusted = false;
  /** Its files are still being downloaded. */
  isArriving = false;
  /** Why a round of file sync does not finish. */
  syncProblem?: string;
  /** Nobody let other devices in here, so none of them can call it. */
  isRemoteOff = false;
  hasCloudFeatures = true;
  readonly unpaired = new Set<string>();
  parents: Record<string, string> = {};
  readonly busy = new Set<string>();
  readonly tasks = new Set<string>();
  readonly released: string[] = [];
  readonly deletedCopies: string[] = [];
  readonly changes: SessionMovesChange[] = [];
  onRelease?: () => void | Promise<void>;
  kind: "desktop" | "cloud" = "desktop";
  /** What the machine does, for Pine Cloud. */
  cloud?: CloudStatus;
  /** How often it does not answer that it looked after a move. */
  missedChecks = 0;
  readonly checked: string[] = [];

  constructor(
    readonly id: string,
    readonly root: string,
    readonly network: TestNetwork,
  ) {
    this.folder = path.join(root, "files");
    const projectRoot = path.join(root, "projects", PROJECT);
    this.dataPaths = {
      projectRoot,
      attachmentsRoot: path.join(projectRoot, "attachments"),
      cacheRoot: path.join(projectRoot, "cache"),
      sessionsRoot: path.join(projectRoot, "sessions"),
    };
  }

  project(): PineProject {
    return {
      id: PROJECT,
      name: "Project",
      defaultFolderId: `folder-${this.id}`,
      folders: [{ id: `folder-${this.id}`, name: "files", path: this.folder }],
      sessionParents: { ...this.parents },
    } as unknown as PineProject;
  }

  /** Starts Pine, or starts it again after it was stopped at any point. */
  async start(): Promise<void> {
    this.moves?.stop();
    const host: SessionMoveHost = {
      device: { name: this.id, platform: "darwin" },
      projects: () => Promise.resolve([this.project()]),
      project: () => Promise.resolve(this.project()),
      dataPaths: () => this.dataPaths,
      isBusy: (id) => this.busy.has(id),
      hasRunningTasks: (id) => this.tasks.has(id),
      isAssistant: () => Promise.resolve(false),
      release: async (_project, id) => {
        await this.onRelease?.();
        this.released.push(id);
        this.tasks.delete(id);
      },
      link: (_project, parent, children) => {
        for (const child of children) this.parents[child] = parent;
        return Promise.resolve();
      },
      deleteCopy: async (_project, id) => {
        const gone = [
          id,
          ...Object.keys(this.parents).filter((c) => this.parents[c] === id),
        ];
        for (const file of (
          await findSessionFiles(this.dataPaths.sessionsRoot, new Set(gone))
        ).values())
          await rm(file);
        this.deletedCopies.push(...gone);
      },
      sessionsChanged: () => undefined,
      changed: (change) => void this.changes.push(change),
    };
    this.moves = new SessionMoves(
      { ...host, isOn: () => this.hasCloudFeatures },
      this.ports(),
    );
    await this.moves.load();
    this.moves.setConversationSync(this.syncs);
    this.openings = new DeviceOpenings({
      directory: path.join(this.root, "incoming-drafts"),
      attachmentsRoot: () => this.dataPaths.attachmentsRoot,
      projectOf: (id) => this.moves.projectOf(id),
      workspace: () => this.workspace(),
      isArriving: () => this.isArriving,
    });
  }

  setSync(isOn: boolean): void {
    this.syncs = isOn;
    this.moves.setConversationSync(isOn);
  }

  private workspace() {
    return Promise.resolve(
      this.hasWorkspace
        ? {
            id: WORKSPACE,
            folders: [{ id: "shared", path: this.folder }],
            isSynced: this.isSynced,
            isKeyUntrusted: this.isKeyUntrusted,
          }
        : undefined,
    );
  }

  private readonly service = {
    current: undefined as ReturnType<TestSyncServer["connect"]> | undefined,
  };

  private ports(): SessionMovePorts {
    const cipher = createTestCipher();
    return {
      devices: () =>
        Promise.resolve(
          [...this.network.devices.values()].map((device) => ({
            id: device.id,
            name: device.id,
            kind: device.kind,
            host: `${device.id}.test`,
            isThisDevice: device === this,
            isPaired: !this.unpaired.has(device.id),
            ...(device.isRemoteOff ? { host: undefined } : {}),
            ...(device.cloud ? { cloud: device.cloud } : {}),
            isOnline: device.isOnline,
          })) as never,
        ),
      invoke: (id, channel, request) =>
        this.network.invoke(id, channel, request),
      hasSync: () => this.canSyncAtAll,
      workspace: () => this.workspace(),
      isOff: () => !this.hasWorkspace,
      syncNow: () =>
        this.canSync && !this.syncProblem
          ? Promise.resolve()
          : Promise.reject(
              new FilesNotSyncedError(this.syncProblem ?? "offline"),
            ),
      cloud: () => {
        this.service.current ??= this.network.server.connect();
        return Promise.resolve({
          service: this.service.current,
          cipher,
          deviceId: this.id,
        });
      },
      onChange: () => () => undefined,
    };
  }

  async write(id: string, texts: string[]): Promise<string> {
    const directory = projectSessionDirectory(
      this.dataPaths.sessionsRoot,
      this.folder,
    );
    await mkdir(directory, { recursive: true });
    const file = path.join(directory, `2026-12-01_${id}.jsonl`);
    const time = "2026-12-01T00:00:00.000Z";
    const lines: object[] = [
      { type: "session", version: 3, id, timestamp: time, cwd: this.folder },
    ];
    texts.forEach((text, index) =>
      lines.push({
        type: "message",
        id: `0000000${index}`,
        parentId: index ? `0000000${index - 1}` : null,
        timestamp: time,
        message: { role: "user", content: [{ type: "text", text }] },
      }),
    );
    await writeFile(file, lines.map((line) => JSON.stringify(line)).join("\n"));
    return file;
  }

  /** What a session holds here; undefined without it. */
  async read(id: string): Promise<string | undefined> {
    const file = (
      await findSessionFiles(this.dataPaths.sessionsRoot, new Set([id]))
    ).get(id);
    return file && readFile(file, "utf8");
  }

  /** What Pine does when the person deletes a conversation here. */
  async delete(id = ROOT): Promise<void> {
    this.moves.assertDeletable(id);
    for (const file of (
      await findSessionFiles(this.dataPaths.sessionsRoot, new Set([id]))
    ).values())
      await rm(file);
    await this.moves.deleted(PROJECT, id);
  }

  /** The person or the model says something more. */
  async say(id: string, text: string): Promise<void> {
    const file = (
      await findSessionFiles(this.dataPaths.sessionsRoot, new Set([id]))
    ).get(id)!;
    const before = (await readFile(file, "utf8")).trimEnd();
    await writeFile(
      file,
      `${before}\n${JSON.stringify({
        type: "message",
        id: `${this.id}-${before.length}`,
        parentId: null,
        timestamp: "2026-12-01T00:00:00.000Z",
        message: { role: "user", content: [{ type: "text", text }] },
      })}\n`,
    );
  }

  /** Whether the conversation could be continued here. */
  async canContinue(id = ROOT): Promise<boolean> {
    return !this.moves.isElsewhere(id) && (await this.read(id)) !== undefined;
  }

  phase(id = ROOT) {
    return this.moves.list(PROJECT).then((moves) => moves[id]?.phase);
  }
}

export class TestNetwork {
  readonly server = new TestSyncServer();
  readonly devices = new Map<string, TestDevice>();
  /** Whether conversations sync by themselves on devices added from now on. */
  syncs = false;
  /** While set, devices do not reach each other, only the cloud. */
  isCut = false;

  async add(id: string, root: string): Promise<TestDevice> {
    const device = new TestDevice(id, root, this);
    device.syncs = this.syncs;
    this.devices.set(id, device);
    await mkdir(device.folder, { recursive: true });
    await device.start();
    return device;
  }

  async invoke(
    id: string,
    channel: string,
    request: unknown,
  ): Promise<unknown> {
    const device = this.devices.get(id);
    if (!device?.isOnline || this.isCut) throw new Error("Not reachable.");
    const { moves, openings } = device;
    const body = request as {
      workspaceId: string;
      sessionId: string;
      to: string;
    };
    switch (channel) {
      case HAS_WORKSPACE_CHANNEL:
        return (await moves.projectOf(body.workspaceId)) !== undefined;
      case BRING_SESSION_CHANNEL:
        return moves.bring(body);
      case LOCATE_WORKSPACE_CHANNEL:
        return (await moves.projectOf(body.workspaceId)) ?? null;
      case LIST_ENVIRONMENTS_CHANNEL:
        return moves.environments(request as never);
      case MOVE_SESSION_CHANNEL:
        return moves.move(request as never);
      case SYNC_FOR_MOVE_CHANNEL:
        return moves.syncNow((request as { projectId: string }).projectId);
      case RECEIVE_DRAFT_FILE_CHANNEL:
        return openings.receiveFile(DraftFileSchema.parse(request));
      case RECEIVE_DRAFT_CHANNEL:
        return openings.receiveDraft(DraftSchema.parse(request));
      // Tests decide when a device looks.
      case CHECK_MOVES_CHANNEL:
        if (device.missedChecks > 0) {
          device.missedChecks -= 1;
          throw new Error("Not reachable.");
        }
        device.checked.push(body.workspaceId);
        return undefined;
      default:
        throw new Error(`Unknown channel ${channel}`);
    }
  }
}

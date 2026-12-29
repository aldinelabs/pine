// @vitest-environment node
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  accountKeyId,
  generateAccountKey,
  type SyncService,
} from "@pine/account-sync";
import { MemorySyncServer } from "@pine/account-sync/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { projectSessionDirectory } from "../../../shared/sessionPaths";
import {
  BRING_SESSION_CHANNEL,
  CHECK_MOVES_CHANNEL,
  HAS_WORKSPACE_CHANNEL,
} from "../../../shared/sessionMoves";
import { decodeWebJson, encodeWebJson } from "../../../shared/webControl";
import { ProjectRepository } from "../../projects/projectRepository";
import type { DeviceLinkState } from "../../remote/deviceLink";
import { AccountSync } from "../../sync/accountSync";
import { joinSyncParts } from "../../sync/createSyncParts";
import { FakeSource } from "../../sync/__tests__/fakes";
import { AskingDevices } from "../askingDevices";
import { createCloudMovePorts } from "../cloudPorts";
import { createSessionMovePorts, type SessionMoveParts } from "../ports";
import { SessionMoves } from "../sessionMoves";
import { findSessionFiles } from "../sessionPackage";

/** Real encryption, file sync, folders and ports; only the network is not. */

const FOLDER_ID = "6f1f3f0e-6f55-4c1c-9d43-3c1f5a0e8a01";
const SESSION = "22222222-2222-4222-8222-222222222222";
const PATIENCE = { timeout: 15_000, interval: 50 };
const ok = { ok: true };
const CLOUD = "pine-cloud";

const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => Buffer.from(text).reverse(),
  decryptString: (sealed: Buffer) => Buffer.from(sealed).reverse().toString(),
};

let root: string;
let server: MemorySyncServer;
/** Loses the reply to commits, which the client then sends again. */
let losesReplies: boolean;
const devices = new Map<string, Device>();

function connect(): SyncService {
  const service = server.connect();
  return new Proxy(service, {
    get(target, name: keyof SyncService) {
      if (name !== "commit") return target[name];
      const commit: SyncService["commit"] = async (...request) => {
        const result = await target.commit(...request);
        return losesReplies && result.kind === "committed"
          ? target.commit(...request)
          : result;
      };
      return commit;
    },
  });
}

class Device {
  readonly repository: ProjectRepository;
  readonly sync: AccountSync;
  readonly moves: SessionMoves;
  readonly states = new Set<(state: DeviceLinkState) => void>();
  isOnline = true;
  connections = 0;
  readonly asking: AskingDevices;

  constructor(readonly name: string) {
    const directory = path.join(root, name);
    this.repository = new ProjectRepository(path.join(directory, "projects"));
    const { repository } = this;
    const own = { id: name, name };
    const isCloud = name === CLOUD;
    this.asking = new AskingDevices(path.join(directory, "asking.json"));
    this.sync = new AccountSync({
      parts: joinSyncParts(connect(), {
        storage,
        directory,
        device: own,
        accountId: () => Promise.resolve("someone"),
      }),
      directory,
      device: own,
      isSignedIn: () => true,
      source: new FakeSource(),
      watchSettings: () => () => undefined,
      watchFolders: () => () => undefined,
      openPasskeyPage: () => Promise.resolve(),
      projects: {
        list: () => repository.list(),
        get: (id) => repository.get(id),
        create: (input) => repository.create(input),
        setIcon: async (id, projectIcon) => {
          await repository.updateAppearance(id, { projectIcon });
        },
        dataRoot: (id) => repository.dataPaths(id).projectRoot,
        changed: () => undefined,
        isBusy: () => false,
      },
      onChanged: () => undefined,
      onSettingsApplied: () => undefined,
      ...(isCloud
        ? { cloud: { projectsDirectory: path.join(root, "home", "projects") } }
        : {}),
    });
    this.moves = new SessionMoves(
      {
        device: { name, platform: "darwin" },
        projects: () => repository.list(),
        project: (id) => repository.get(id),
        dataPaths: (id) => repository.dataPaths(id),
        isBusy: () => false,
        hasRunningTasks: () => false,
        isAssistant: () => Promise.resolve(false),
        release: () => Promise.resolve(),
        link: () => Promise.resolve(),
        deleteCopy: () => Promise.resolve(),
        sessionsChanged: () => undefined,
        changed: () => undefined,
      },
      isCloud
        ? createCloudMovePorts({
            device: own,
            asking: this.asking,
            sync: () => this.sync,
            project: (id) => repository.get(id),
            directory: path.join(directory, "session-arrivals"),
          })
        : createSessionMovePorts({
            links: this.links(),
            ownId: () => Promise.resolve(name),
            sync: () => this.sync,
            project: (id) => repository.get(id),
            busyRetryMs: 50,
          }),
    );
  }

  private links(): SessionMoveParts["links"] {
    const others = () =>
      [...devices.values()].filter((device) => device !== this);
    const stateOf = (device: Device): DeviceLinkState =>
      device.isOnline
        ? { state: "connected" }
        : { state: "failed", problem: "offline" };
    return {
      paired: () => others().map(({ name }) => ({ id: name, name })),
      devices: () =>
        Promise.resolve({
          status: "ready",
          devices: [...devices.values()].map((device) => ({
            id: device.name,
            name: device.name,
            kind: "desktop",
            host: { room: "room", signaling: "https://signaling.test" },
            isThisDevice: device === this,
            isPaired: false,
            isOnline: device.isOnline,
          })) as never,
        }),
      connect: (id, onState) => {
        const device = devices.get(id)!;
        this.connections += 1;
        // Connecting takes a moment, like the real way to a device.
        let state: DeviceLinkState = { state: "connecting" };
        const arrive = () => {
          state = stateOf(device);
          onState(state);
        };
        setTimeout(arrive, 5);
        return {
          get state() {
            return state;
          },
          connect: () => {
            state = { state: "connecting" };
            setTimeout(arrive, 5);
          },
          handle: (request: Request) => {
            // The real one says so in a header of each request.
            device.asking.saw({ id: this.name, name: `${this.name}'s name` });
            return device.answer(request);
          },
        } as never;
      },
      disconnect: () => undefined,
    };
  }

  private async answer(request: Request): Promise<Response> {
    if (!this.isOnline) return new Response(null, { status: 502 });
    expect(new URL(request.url).pathname).toBe("/api/rpc");
    const { channel, request: body } = decodeWebJson(await request.text()) as {
      channel: string;
      request: never;
    };
    const { workspaceId } = body as { workspaceId: string };
    const work = async (): Promise<unknown> => {
      switch (channel) {
        case HAS_WORKSPACE_CHANNEL:
          return this.moves.hasWorkspace(workspaceId);
        case BRING_SESSION_CHANNEL:
          return this.moves.bring(body);
        case CHECK_MOVES_CHANNEL:
          return this.moves.checkWorkspace(workspaceId);
        default:
          throw new Error(`Unknown channel ${channel}`);
      }
    };
    return new Response(encodeWebJson({ result: (await work()) ?? null }));
  }

  async session(projectId: string): Promise<string | undefined> {
    const { sessionsRoot } = this.repository.dataPaths(projectId);
    const files = await findSessionFiles(sessionsRoot, new Set([SESSION]));
    const file = files.get(SESSION);
    return file && readFile(file, "utf8");
  }
}

async function start(name: string): Promise<Device> {
  await mkdir(path.join(root, name, "projects"), { recursive: true });
  const device = new Device(name);
  devices.set(name, device);
  await device.moves.load();
  // As in Pine: sync is still on its way when this begins to follow it.
  device.moves.start();
  await device.sync.start();
  return device;
}

let mac: Device;
let pc: Device;
let macProject: string;
let pcProject: string;
let macFolder: string;
let pcFolder: string;
const fromMac = () => ({ projectId: macProject, sessionId: SESSION });
const toPc = () => ({ ...fromMac(), deviceId: "pc" });

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  root = await mkdtemp(path.join(tmpdir(), "pine-real-moves-"));
  server = new MemorySyncServer();
  losesReplies = false;
  [mac, pc] = [await start("mac"), await start("pc")];

  macFolder = path.join(root, "mac-files");
  await mkdir(macFolder);
  await writeFile(path.join(macFolder, "notes.md"), "one\n");
  const project = await mac.repository.create({
    name: "Notes",
    defaultFolderId: FOLDER_ID,
    folders: [
      { id: FOLDER_ID, name: "Notes", path: macFolder, access: "read-write" },
    ],
  });
  macProject = project.id;
  expect(
    await mac.sync.startProject({ projectId: macProject, choices: {} }),
  ).toEqual(ok);
  expect(await mac.sync.syncProject(macProject)).toEqual(ok);
  const listed = await pc.sync.cloudWorkspaces();
  if (!listed.ok) throw new Error(listed.problem);
  const parentPath = path.join(root, "pc-files");
  await mkdir(parentPath);
  const added = await pc.sync.addWorkspace({
    workspaceId: listed.workspaces[0].id,
    parentPath,
  });
  if (!added.ok) throw new Error(added.problem);
  pcProject = added.projectId;
  expect(await pc.sync.syncProject(pcProject)).toEqual(ok);
  pcFolder = (await pc.repository.get(pcProject)).folders[0].path;

  const directory = projectSessionDirectory(
    mac.repository.dataPaths(macProject).sessionsRoot,
    macFolder,
  );
  await mkdir(directory, { recursive: true });
  const timestamp = "2026-12-01T00:00:00.000Z";
  await writeFile(
    path.join(directory, `2026-12-01_${SESSION}.jsonl`),
    [
      { type: "session", version: 3, id: SESSION, timestamp, cwd: macFolder },
      {
        type: "message",
        id: "00000001",
        parentId: null,
        timestamp,
        message: { role: "user", content: [{ type: "text", text: "Hello" }] },
      },
    ]
      .map((line) => JSON.stringify(line))
      .join("\n"),
  );
}, 30_000);

afterEach(async () => {
  for (const device of devices.values()) device.moves.stop();
  await Promise.all([...devices.values()].map(({ sync }) => sync.stop()));
  devices.clear();
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
});

const phase = async (device: Device, projectId: string) =>
  (await device.moves.list(projectId))[SESSION]?.phase;

/** Nobody asks for a check: what happens in the cloud has to be noticed. */
async function expectOnPc(): Promise<void> {
  await expect.poll(() => pc.session(pcProject), PATIENCE).toContain("Hello");
  await expect.poll(() => phase(mac, macProject), PATIENCE).toBe("away");
  expect(pc.moves.isElsewhere(SESSION)).toBe(false);
  expect(mac.moves.isElsewhere(SESSION)).toBe(true);
}

async function goPrivate(): Promise<string> {
  const code = await mac.sync.newRecoveryCode();
  expect(await mac.sync.makePrivate(code)).toEqual(ok);
  await expect
    .poll(async () => (await mac.sync.syncProject(macProject)).ok, PATIENCE)
    .toBe(true);
  return code;
}

describe("moving with the real parts", () => {
  it.each([false, true])(
    "goes there with its files and comes back (replies lost: %s)",
    async (isLossy) => {
      losesReplies = isLossy;
      await writeFile(path.join(macFolder, "latest.md"), "just written");
      expect(await mac.moves.move(toPc())).toEqual(ok);
      await expectOnPc();
      expect(await readFile(path.join(pcFolder, "latest.md"), "utf8")).toBe(
        "just written",
      );
      // Not a file of the person's.
      expect(pc.sync.projectWorkspace(pcProject)?.status.conflicts).toBe(0);

      expect(await mac.moves.continueHere(fromMac())).toEqual(ok);
      await expect
        .poll(() => mac.moves.isElsewhere(SESSION), PATIENCE)
        .toBe(false);
      await expect.poll(() => phase(pc, pcProject), PATIENCE).toBe("away");
      expect(mac.connections).toBe(1);
    },
    40_000,
  );

  it("goes on after the account's key was replaced", async () => {
    expect(await mac.moves.move(toPc())).toEqual(ok);
    await expectOnPc();
    const code = await goPrivate();
    await pc.sync.refresh();
    expect(await pc.sync.unlock(code)).toEqual(ok);
    await expect
      .poll(async () => (await pc.sync.syncProject(pcProject)).ok, PATIENCE)
      .toBe(true);
    expect(await mac.moves.continueHere(fromMac())).toEqual(ok);
    await expect
      .poll(() => mac.moves.isElsewhere(SESSION), PATIENCE)
      .toBe(false);
  }, 60_000);

  it("sends nothing under a key that is not trusted", async () => {
    await goPrivate();
    const service = server.connect();
    const key = generateAccountKey();
    await service.setKeys(
      {
        keyId: await accountKeyId(key),
        mode: "managed",
        key: Buffer.from(key).toString("base64url"),
        locks: [],
      },
      (await service.keys())?.keyId,
    );
    await mac.sync.refresh();
    const heads = async () =>
      (await service.workspaces()).map(({ id, head }) => [id, head]);
    const before = await heads();
    expect(await mac.moves.environments(fromMac())).toMatchObject({
      blocker: "key-untrusted",
    });
    expect(await mac.moves.move(toPc())).toEqual({
      ok: false,
      problem: "key-untrusted",
    });
    expect(mac.moves.isElsewhere(SESSION)).toBe(false);
    expect(await heads()).toEqual(before);
  }, 40_000);

  it("says when the other device does not answer", async () => {
    pc.isOnline = false;
    expect((await mac.moves.environments(fromMac())).environments).toEqual([
      expect.objectContaining({ id: "mac", isThisDevice: true }),
      expect.objectContaining({ id: "pc", problem: "offline" }),
    ]);
    pc.isOnline = true;
    expect(await mac.moves.move(toPc())).toEqual(ok);
    await expectOnPc();
  }, 40_000);

  it("goes to the machine in the cloud, which has no such project yet, and back", async () => {
    const cloud = await start(CLOUD);
    await expect.poll(() => cloud.sync.accountCloud(), PATIENCE).toBeDefined();
    const isHere = async () =>
      (await cloud.repository.list()).find(({ name }) => name === "Notes");
    // Listing it does not download anything.
    expect(
      (await mac.moves.environments(fromMac())).environments.map(
        ({ id, problem }) => [id, problem],
      ),
    ).toContainEqual([CLOUD, undefined]);
    expect(await isHere()).toBeUndefined();

    expect(await mac.moves.move({ ...fromMac(), deviceId: CLOUD })).toEqual(ok);
    await expect.poll(isHere, PATIENCE).toBeDefined();
    const project = (await isHere())!;
    await expect
      .poll(() => cloud.session(project.id), PATIENCE)
      .toContain("Hello");
    expect(
      await readFile(path.join(project.folders[0].path, "notes.md"), "utf8"),
    ).toBe("one\n");
    await expect.poll(() => phase(mac, macProject), PATIENCE).toBe("away");
    expect(cloud.moves.isElsewhere(SESSION)).toBe(false);

    // The machine cannot reach the computer, which fetches it instead.
    expect(await mac.moves.continueHere(fromMac())).toEqual(ok);
    await expect
      .poll(() => mac.moves.isElsewhere(SESSION), PATIENCE)
      .toBe(false);
    await expect
      .poll(async () => (await cloud.moves.list(project.id))[SESSION], PATIENCE)
      .toMatchObject({ phase: "away", device: { name: "mac's name" } });
  }, 40_000);

  it("finds what was moved to the machine in the cloud while it slept", async () => {
    const cloud = await start(CLOUD);
    await expect.poll(() => cloud.sync.accountCloud(), PATIENCE).toBeDefined();
    cloud.moves.stop();
    expect(await mac.moves.move({ ...fromMac(), deviceId: CLOUD })).toEqual(ok);
    await cloud.sync.stop();
    const awake = await start(CLOUD);
    const project = async () =>
      (await awake.repository.list()).find(({ name }) => name === "Notes")?.id;
    await expect
      .poll(async () => {
        const id = await project();
        return id && (await awake.session(id));
      }, PATIENCE)
      .toContain("Hello");
    await expect.poll(() => phase(mac, macProject), PATIENCE).toBe("away");
  }, 40_000);
});

describe("reading and continuing with the real parts", () => {
  beforeEach(() => {
    for (const device of [mac, pc]) device.moves.setConversationSync(true);
  });
  const PC_FILE = "notes.md";
  const onPc = () => ({ projectId: pcProject, sessionId: SESSION });

  it("shows it on the other device, which can go on without this one", async () => {
    mac.moves.sessionsChanged();
    await expect.poll(() => pc.session(pcProject), PATIENCE).toContain("Hello");
    await expect.poll(() => phase(pc, pcProject), PATIENCE).toBe("away");
    expect(mac.moves.isElsewhere(SESSION)).toBe(false);
    mac.isOnline = false;
    expect(await pc.moves.continueHere(onPc())).toEqual(ok);
    await expectOnPc();
    expect(await readFile(path.join(pcFolder, PC_FILE), "utf8")).toBe("one\n");
  }, 30_000);

  it("goes on after the account's key was replaced", async () => {
    mac.moves.sessionsChanged();
    await expect.poll(() => pc.session(pcProject), PATIENCE).toContain("Hello");
    await expect.poll(() => phase(pc, pcProject), PATIENCE).toBe("away");
    const before = await pc.session(pcProject);
    const code = await goPrivate();
    expect(await pc.moves.continueHere(onPc())).toMatchObject({ ok: false });
    expect(await pc.sync.unlock(code)).toEqual(ok);
    await expect
      .poll(async () => (await pc.sync.syncProject(pcProject)).ok, PATIENCE)
      .toBe(true);
    // Nothing came apart or appeared twice on the way.
    expect(await phase(pc, pcProject)).toBe("away");
    expect(await pc.session(pcProject)).toBe(before);
    await expect
      .poll(async () => (await pc.moves.continueHere(onPc())).ok, PATIENCE)
      .toBe(true);
    await expectOnPc();
    const { sessionsRoot } = mac.repository.dataPaths(macProject);
    expect(
      (await readdir(sessionsRoot, { recursive: true })).filter((name) =>
        name.endsWith(".jsonl"),
      ),
    ).toHaveLength(1);
  }, 40_000);
});

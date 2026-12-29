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
  AccountKeys,
  type AccountKeyStore,
  generateAccountKey,
  SyncError,
  type SyncService,
} from "@pine/account-sync";
import { MemorySyncServer } from "@pine/account-sync/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ProjectRepository } from "../../projects/projectRepository";
import { AccountSync } from "../accountSync";
import { joinSyncParts } from "../createSyncParts";
import { FakeSource } from "./fakes";

/** The real encryption, engine and folders; only the network is missing. */

const FOLDER_ID = "6f1f3f0e-6f55-4c1c-9d43-3c1f5a0e8a01";
const PATIENCE = { timeout: 15_000, interval: 50 };

let root: string;
let server: MemorySyncServer;
let connect: () => SyncService;
const running: AccountSync[] = [];

const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => Buffer.from(text).reverse(),
  decryptString: (sealed: Buffer) => Buffer.from(sealed).reverse().toString(),
};

async function device(name: string) {
  const directory = path.join(root, name);
  await mkdir(path.join(directory, "projects"), { recursive: true });
  const repository = new ProjectRepository(path.join(directory, "projects"));
  const source = new FakeSource();
  const own = { id: name, name };
  /** The requests that the passkey page was opened with. */
  const pages: (string | undefined)[] = [];
  const make = async () => {
    const sync = new AccountSync({
      parts: joinSyncParts(connect(), {
        storage,
        directory,
        device: own,
        accountId: () => Promise.resolve("someone"),
      }),
      directory,
      device: own,
      isSignedIn: () => true,
      source,
      watchSettings: () => () => undefined,
      watchFolders: () => () => undefined,
      openPasskeyPage: (request) => {
        pages.push(request);
        return Promise.resolve();
      },
      projects: {
        list: () => repository.list(),
        get: (id) => repository.get(id),
        create: (input) => repository.create(input),
        dataRoot: (id) => repository.dataPaths(id).projectRoot,
        changed: () => undefined,
        isBusy: () => false,
      },
      onChanged: () => undefined,
      onSettingsApplied: () => undefined,
    });
    running.push(sync);
    await sync.start();
    return sync;
  };
  return { directory, make, pages, repository, source, sync: await make() };
}

type Device = Awaited<ReturnType<typeof device>>;

/** A project on the first device, and the same one added on the second. */
async function shared(mac: Device, pc: Device) {
  const macFolder = path.join(root, "mac-files");
  await mkdir(macFolder);
  await writeFile(path.join(macFolder, "notes.md"), "one\ntwo\nthree\n");
  await mkdir(path.join(macFolder, "node_modules"));
  await writeFile(path.join(macFolder, "node_modules", "big.js"), "x");
  const project = await mac.repository.create({
    name: "Notes",
    defaultFolderId: FOLDER_ID,
    folders: [
      { id: FOLDER_ID, name: "Notes", path: macFolder, access: "read-write" },
    ],
  });
  expect(
    await mac.sync.startProject({ projectId: project.id, choices: {} }),
  ).toEqual({ ok: true });
  expect(await mac.sync.syncProject(project.id)).toEqual({ ok: true });

  const listed = await pc.sync.cloudWorkspaces();
  if (!listed.ok) throw new Error(listed.problem);
  const parentPath = path.join(root, "pc-files");
  await mkdir(parentPath);
  const added = await pc.sync.addWorkspace({
    workspaceId: listed.workspaces[0].id,
    parentPath,
  });
  if (!added.ok) throw new Error(added.problem);
  expect(await pc.sync.syncProject(added.projectId)).toEqual({ ok: true });
  const { folders } = await pc.repository.get(added.projectId);
  return {
    macProject: project.id,
    pcProject: added.projectId,
    macFolder,
    pcFolder: folders[0].path,
  };
}

const text = (...parts: string[]) => readFile(path.join(...parts), "utf8");

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-devices-"));
  server = new MemorySyncServer();
  connect = () => server.connect();
});
afterEach(async () => {
  await Promise.all(running.splice(0).map((sync) => sync.stop()));
  await rm(root, { recursive: true, force: true });
});

describe("two devices of one account", () => {
  it("shares settings", async () => {
    const mac = await device("mac");
    mac.source.values.set("a", "dark");
    expect(await mac.sync.setSettings({ enabled: true })).toEqual({ ok: true });
    const pc = await device("pc");
    pc.source.values.set("a", "light");
    await pc.sync.setSettings({ enabled: true, keep: "account" });
    expect(pc.source.values.get("a")).toBe("dark");
  });

  it("shares files, merges edits and keeps both when they clash", async () => {
    const [mac, pc] = [await device("mac"), await device("pc")];
    const { macProject, pcProject, macFolder, pcFolder } = await shared(
      mac,
      pc,
    );
    expect(await readdir(pcFolder)).toEqual(["notes.md"]);

    await writeFile(path.join(macFolder, "notes.md"), "ONE\ntwo\nthree\n");
    await writeFile(path.join(pcFolder, "notes.md"), "one\ntwo\nTHREE\n");
    for (const [side, id] of [
      [mac, macProject],
      [pc, pcProject],
      [mac, macProject],
    ] as const)
      expect(await side.sync.syncProject(id)).toEqual({ ok: true });
    expect(await text(macFolder, "notes.md")).toBe("ONE\ntwo\nTHREE\n");
    expect(await text(pcFolder, "notes.md")).toBe("ONE\ntwo\nTHREE\n");

    await writeFile(path.join(macFolder, "notes.md"), "mac\n");
    await writeFile(path.join(pcFolder, "notes.md"), "pc\n");
    await mac.sync.syncProject(macProject);
    await pc.sync.syncProject(pcProject);
    expect(pc.sync.projectWorkspace(pcProject)?.status.conflicts).toBe(1);
    const kept = await Promise.all(
      (await readdir(pcFolder)).map((name) => text(pcFolder, name)),
    );
    expect(kept.sort()).toEqual(["mac\n", "pc\n"]);
  });

  it("goes on after a restart, and with the key only the devices have", async () => {
    const [mac, pc] = [await device("mac"), await device("pc")];
    const { macProject, pcProject, macFolder, pcFolder } = await shared(
      mac,
      pc,
    );
    const code = await mac.sync.newRecoveryCode();
    expect(await mac.sync.makePrivate(code)).toEqual({ ok: true });
    await expect
      .poll(async () => (await mac.sync.syncProject(macProject)).ok, PATIENCE)
      .toBe(true);
    await pc.sync.refresh();
    expect(pc.sync.status().isLocked).toBe(true);
    expect(await pc.sync.unlock("ABCD-EFGH")).toMatchObject({
      problem: "wrong-code",
    });
    expect(await pc.sync.unlock(code)).toEqual({ ok: true });

    await mac.sync.stop();
    const again = await mac.make();
    await writeFile(path.join(macFolder, "later.md"), "later");
    await expect
      .poll(async () => (await again.syncProject(macProject)).ok, PATIENCE)
      .toBe(true);
    await expect
      .poll(async () => {
        await pc.sync.syncProject(pcProject);
        return text(pcFolder, "later.md").catch(() => "");
      }, PATIENCE)
      .toBe("later");
    expect(await text(pcFolder, "notes.md")).toBe("one\ntwo\nthree\n");
  }, 40_000);

  it("unlocks a device from another with the code it shows", async () => {
    const mac = await device("mac");
    await mac.sync.setSettings({ enabled: true });
    expect(
      await mac.sync.makePrivate(await mac.sync.newRecoveryCode()),
    ).toEqual({ ok: true });
    const pc = await device("pc");
    await pc.sync.refresh();
    expect(pc.sync.status().isLocked).toBe(true);
    expect(await pc.sync.requestUnlock()).toEqual({ ok: true });
    const { code } = (await pc.sync.privacy()).waiting ?? {};
    const [asked] = (await mac.sync.privacy()).requests;
    expect(
      await mac.sync.answerUnlock({ id: asked.id, code: "00000-00000" }),
    ).toMatchObject({ problem: "wrong-code" });
    expect(
      await mac.sync.answerUnlock({ id: asked.id, code: code ?? "" }),
    ).toEqual({ ok: true });
    await expect.poll(() => pc.sync.status().isLocked, PATIENCE).toBe(false);
  }, 20_000);
});

async function privateMac() {
  const mac = await device("mac");
  mac.source.values.set("a", "dark");
  await mac.sync.setSettings({ enabled: true });
  const code = await mac.sync.newRecoveryCode();
  expect(await mac.sync.makePrivate(code)).toEqual({ ok: true });
  return { mac, code };
}

const keyIds = async () => {
  const service = server.connect();
  const [state, { items }, workspaces] = await Promise.all([
    service.keys(),
    service.settings(),
    service.workspaces(),
  ]);
  return {
    current: state?.keyId,
    used: new Set(
      [...Object.values(items), ...workspaces].map(({ keyId }) => keyId),
    ),
  };
};

/** What the page of Aldine Account does, with a key store that only it has. */
function passkeyPage() {
  let stored: Parameters<AccountKeyStore["write"]>[0] | undefined;
  return new AccountKeys({
    service: server.connect(),
    deviceName: "Add a passkey (Chrome)",
    store: {
      read: () => Promise.resolve(stored),
      write: (keys) => {
        stored = keys;
        return Promise.resolve();
      },
    },
  });
}

describe("a passkey", () => {
  const passkey = {
    credentialId: "AAECAw",
    secret: new Uint8Array(32).fill(7),
  };

  it("is added on the page and then unlocks another device", async () => {
    const { mac } = await privateMac();
    expect(await mac.sync.openPasskeyPage("add")).toEqual({ ok: true });
    expect(mac.pages).toEqual([undefined]);
    const adding = passkeyPage();
    const { id, code } = await adding.requestUnlock();
    expect((await mac.sync.privacy()).requests).toMatchObject([
      { id, name: "Add a passkey (Chrome)" },
    ]);
    expect(await mac.sync.answerUnlock({ id, code })).toEqual({ ok: true });
    expect(await adding.unlockAnswer(id)).toMatchObject({ kind: "open" });
    await adding.addPasskey({ ...passkey, name: "iCloud Keychain" });
    await expect
      .poll(async () => (await mac.sync.privacy()).locks, PATIENCE)
      .toContainEqual(
        expect.objectContaining({ kind: "passkey", name: "iCloud Keychain" }),
      );

    const pc = await device("pc");
    await pc.sync.refresh();
    // A locked device knows that there is one to offer.
    expect((await pc.sync.privacy()).locks.map(({ kind }) => kind)).toContain(
      "passkey",
    );
    expect(await pc.sync.openPasskeyPage("unlock")).toEqual({ ok: true });
    const { waiting } = await pc.sync.privacy();
    expect(pc.pages).toEqual([waiting?.id]);
    // Opening it again is still about the code that is shown.
    await pc.sync.openPasskeyPage("unlock");
    expect(pc.pages).toEqual([waiting?.id, waiting?.id]);

    const using = passkeyPage();
    await using.unlockWithPasskey(passkey);
    const asked = (await server.connect().unlockRequests()).find(
      (request) => request.id === waiting?.id,
    );
    if (!asked) throw new Error("Nobody asked.");
    await using.allowUnlock(asked, waiting?.code ?? "");
    await expect.poll(() => pc.sync.status().isLocked, PATIENCE).toBe(false);
  }, 30_000);

  it("opens no page without private mode, or to add one while locked", async () => {
    const open = await device("open");
    await open.sync.setSettings({ enabled: true });
    expect(await open.sync.openPasskeyPage("add")).toMatchObject({ ok: false });
    await open.sync.makePrivate(await open.sync.newRecoveryCode());
    const locked = await device("locked");
    await locked.sync.refresh();
    expect(await locked.sync.openPasskeyPage("add")).toEqual({
      ok: false,
      problem: "locked",
    });
    expect([...open.pages, ...locked.pages]).toEqual([]);
  }, 20_000);
});

describe("a key that this device does not trust", () => {
  /** The service puts a key in place that it made itself. */
  async function expose() {
    const service = server.connect();
    const key = generateAccountKey();
    const keyId = await accountKeyId(key);
    await service.setKeys(
      {
        keyId,
        mode: "managed",
        key: Buffer.from(key).toString("base64url"),
        locks: [],
      },
      (await service.keys())?.keyId,
    );
    return keyId;
  }

  it("sends nothing to a key the service can read before the person agrees", async () => {
    const { mac } = await privateMac();
    const exposed = await expose();
    await mac.sync.refresh();
    expect(mac.sync.status()).toMatchObject({
      untrustedKey: "exposed",
      isLocked: false,
      indicator: { kind: "error", message: "key-untrusted" },
    });

    mac.source.values.set("a", "light");
    const { revision } = await server.connect().settings();
    await mac.sync.refresh();
    expect(await mac.sync.setSettings({ enabled: true })).toEqual({
      ok: false,
      problem: "key-untrusted",
    });
    // Agreeing to something else than what is there does not count.
    expect(await mac.sync.trustKey("missing")).toEqual({
      ok: false,
      problem: "key-untrusted",
    });
    expect((await server.connect().settings()).revision).toBe(revision);
    expect((await keyIds()).used.has(exposed)).toBe(false);

    // Still so after a restart.
    await mac.sync.stop();
    const again = await mac.make();
    expect(again.status().untrustedKey).toBe("exposed");
    expect(await again.trustKey("exposed")).toEqual({ ok: true });
    expect(again.status()).toMatchObject({
      keyMode: "managed",
      settingsEnabled: true,
    });
    expect(again.status().untrustedKey).toBeUndefined();
    await expect
      .poll(async () => (await keyIds()).used, PATIENCE)
      .toEqual(new Set([exposed]));
  }, 40_000);

  it("makes no new key when the service says there is none", async () => {
    let isMissing = false;
    const setKeys: unknown[] = [];
    connect = () =>
      new Proxy(server.connect(), {
        get: (service, name: keyof SyncService) => {
          if (isMissing && name === "keys")
            return () => Promise.resolve(undefined);
          if (isMissing && name === "setKeys")
            return (state: unknown) => {
              setKeys.push(state);
              return Promise.reject(new SyncError("rejected"));
            };
          return service[name];
        },
      });
    const { mac } = await privateMac();
    isMissing = true;
    await mac.sync.refresh();
    expect(mac.sync.status().untrustedKey).toBe("missing");
    expect(await mac.sync.cloudWorkspaces()).toMatchObject({ ok: false });
    expect(await mac.sync.trustKey("missing")).toEqual({ ok: true });
    // Confirming alone starts nothing.
    expect(mac.sync.status()).toMatchObject({
      settingsEnabled: false,
      projects: [],
      indicator: { kind: "quiet" },
    });
    expect(mac.sync.status().untrustedKey).toBeUndefined();
    expect(setKeys).toEqual([]);
  }, 20_000);

  it("goes on by itself once the right key is back", async () => {
    let isMissing = false;
    connect = () =>
      new Proxy(server.connect(), {
        get: (service, name: keyof SyncService) =>
          isMissing && name === "keys"
            ? () => Promise.resolve(undefined)
            : service[name],
      });
    const { mac } = await privateMac();
    isMissing = true;
    await mac.sync.refresh();
    expect(mac.sync.status().untrustedKey).toBe("missing");
    isMissing = false;
    await mac.sync.refresh();
    expect(mac.sync.status()).toMatchObject({
      keyMode: "private",
      settingsEnabled: true,
    });
    expect(mac.sync.status().untrustedKey).toBeUndefined();
  }, 20_000);
});

describe("removing a device", () => {
  const lockOf = async (sync: AccountSync, name: string) =>
    (await sync.privacy()).locks.find((lock) => lock.name === name)?.id ?? "";

  it("shuts it out and leaves the others unlocked", async () => {
    const [mac, pc, lost] = [
      await device("mac"),
      await device("pc"),
      await device("lost"),
    ];
    const { macProject, pcProject, macFolder, pcFolder } = await shared(
      mac,
      pc,
    );
    const first = await mac.sync.newRecoveryCode();
    expect(await mac.sync.makePrivate(first)).toEqual({ ok: true });
    for (const { sync } of [pc, lost]) {
      await sync.refresh();
      expect(await sync.unlock(first)).toEqual({ ok: true });
    }
    await mac.sync.refresh();
    const lockId = await lockOf(mac.sync, "lost");
    const own = await lockOf(mac.sync, "mac");
    const before = await keyIds();

    const typed = await mac.sync.newRecoveryCode();
    expect(await mac.sync.removeDevice({ lockId, typed: first })).toMatchObject(
      { problem: "wrong-code" },
    );
    expect(await mac.sync.removeDevice({ lockId: own, typed })).toMatchObject({
      problem: "failed",
    });
    expect((await keyIds()).current).toBe(before.current);

    expect(await mac.sync.removeDevice({ lockId, typed })).toEqual({
      ok: true,
    });
    const after = await keyIds();
    expect(after.current).not.toBe(before.current);
    expect(after.used).toEqual(new Set([after.current]));
    expect(
      (await mac.sync.privacy()).locks.map(({ name }) => name).sort(),
    ).toEqual(["Recovery code", "mac", "pc"]);

    await lost.sync.refresh();
    expect(lost.sync.status().isLocked).toBe(true);
    expect(await lost.sync.unlock(first)).toMatchObject({
      problem: "wrong-code",
    });
    await pc.sync.refresh();
    expect(pc.sync.status().isLocked).toBe(false);

    await writeFile(path.join(macFolder, "later.md"), "later");
    await expect
      .poll(async () => (await mac.sync.syncProject(macProject)).ok, PATIENCE)
      .toBe(true);
    await expect
      .poll(async () => {
        await pc.sync.syncProject(pcProject);
        return text(pcFolder, "later.md").catch(() => "");
      }, PATIENCE)
      .toBe("later");
  }, 60_000);

  it("changes no key without room for the second copy", async () => {
    server = new MemorySyncServer({ limit: 1_500 });
    const [mac, pc] = [await device("mac"), await device("pc")];
    const { macProject, macFolder } = await shared(mac, pc);
    await writeFile(path.join(macFolder, "large.bin"), "x".repeat(900));
    expect(await mac.sync.syncProject(macProject)).toEqual({ ok: true });
    const before = await keyIds();
    expect(
      await mac.sync.makePrivate(await mac.sync.newRecoveryCode()),
    ).toEqual({ ok: false, problem: "full" });
    expect(await keyIds()).toEqual(before);
    expect(await mac.sync.syncProject(macProject)).toMatchObject({ ok: true });
  }, 20_000);

  it("seals everything anew even when only the reply got lost", async () => {
    const mac = await device("mac");
    mac.source.values.set("a", "dark");
    await mac.sync.setSettings({ enabled: true });
    const before = await keyIds();
    server.after = (method) => {
      if (method !== "setKeys") return;
      server.before = () => {
        throw new SyncError("offline");
      };
      throw new SyncError("offline");
    };
    expect(
      await mac.sync.makePrivate(await mac.sync.newRecoveryCode()),
    ).toEqual({ ok: false, problem: "offline" });
    server.before = undefined;
    server.after = undefined;
    await mac.sync.refresh();
    const after = await keyIds();
    expect(after.current).not.toBe(before.current);
    expect(after.used).toEqual(new Set([after.current]));
    expect(mac.sync.status().keyMode).toBe("private");
  }, 20_000);
});

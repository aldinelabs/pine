import { describe, expect, it } from "vitest";
import {
  AccountKeyError,
  AccountKeys,
  type AccountKeyStatus,
  createRecoveryCode,
  generateAccountKey,
  accountKeyId,
  type KeyLock,
  type StoredAccountKeys,
  SyncError,
  type SyncService,
} from "..";
import { toBase64Url, utf8 } from "../encoding";
import { MemorySyncServer } from "../testing";

interface Device {
  keys: AccountKeys;
  service: SyncService;
  stored(): StoredAccountKeys;
  /** The same device after Pine was started again. */
  restart(): AccountKeys;
}

function device(server: MemorySyncServer, deviceName: string): Device {
  let stored: StoredAccountKeys | undefined;
  const service = server.connect();
  const make = () =>
    new AccountKeys({
      service,
      deviceName,
      store: {
        read: async () => structuredClone(stored),
        write: async (keys) => {
          stored = structuredClone(keys);
        },
      },
    });
  return { keys: make(), service, stored: () => stored!, restart: make };
}

function open(status: unknown) {
  expect(status).toMatchObject({ kind: "open" });
  return status as Extract<AccountKeyStatus, { kind: "open" }>;
}

async function codes() {
  const recoveryCode = await createRecoveryCode();
  return { recoveryCode, confirmation: recoveryCode.toLowerCase() };
}

async function privateAccount() {
  const server = new MemorySyncServer();
  const a = device(server, "A");
  await a.keys.create();
  const recovery = await codes();
  await a.keys.makePrivate(recovery);
  return { server, a, recovery };
}

/** Puts a state in place as a dishonest service could. */
async function forge(
  server: MemorySyncServer,
  change: (
    state: NonNullable<Awaited<ReturnType<SyncService["keys"]>>>,
  ) => unknown,
) {
  const service = server.connect();
  const state = (await service.keys())!;
  const previous = state.keyId;
  await change(state);
  await service.setKeys(state, previous);
}

const passkey = (fill: number, credentialId = "Y3JlZA") => ({
  credentialId,
  name: "Phone",
  secret: new Uint8Array(32).fill(fill),
});

describe("managed mode", () => {
  it("makes a key once and opens it everywhere", async () => {
    const server = new MemorySyncServer();
    const a = device(server, "A");
    const b = device(server, "B");
    expect(await a.keys.load()).toEqual({ kind: "none" });
    const [one, two] = await Promise.all([a.keys.create(), b.keys.create()]);
    expect(open(one).cipher.keyId).toBe(open(two).cipher.keyId);
    expect(open(await b.keys.load()).mode).toBe("managed");
  });

  it("finds out later that the first key had arrived", async () => {
    const server = new MemorySyncServer();
    const a = device(server, "A");
    server.after = (method) => {
      if (method !== "setKeys") return;
      server.before = () => {
        throw new SyncError("offline");
      };
      throw new SyncError("offline");
    };
    await expect(a.keys.create()).rejects.toMatchObject({ reason: "offline" });
    server.before = undefined;
    server.after = undefined;
    const pending = a.stored().pending!.keyId;
    expect(open(await a.restart().load()).cipher.keyId).toBe(pending);
    expect(a.stored().pending).toBeUndefined();
  });

  it("refuses a key that is not the one it is called", async () => {
    const server = new MemorySyncServer();
    await device(server, "A").keys.create();
    await forge(server, (state) => {
      state.key = toBase64Url(generateAccountKey());
    });
    await expect(device(server, "B").keys.load()).rejects.toMatchObject({
      problem: "damaged",
    });
  });
});

describe("private mode", () => {
  it("replaces the key and keeps it from the service", async () => {
    const server = new MemorySyncServer();
    const a = device(server, "A");
    const before = open(await a.keys.create()).cipher;
    const status = open(await a.keys.makePrivate(await codes()));
    expect(status.cipher.keyId).not.toBe(before.keyId);
    expect(status.locks.map(({ kind }) => kind)).toEqual([
      "device",
      "recovery",
    ]);
    expect(status.locks.every(({ isAuthentic }) => isAuthentic)).toBe(true);
    const seen = JSON.stringify(await a.service.keys());
    expect(seen).not.toContain(a.stored().current!.key);
    expect(seen).not.toContain(a.stored().device.privateKey);
  });

  it("needs the recovery code typed back", async () => {
    const server = new MemorySyncServer();
    const a = device(server, "A");
    await a.keys.create();
    const { recoveryCode } = await codes();
    const other = (await codes()).recoveryCode;
    await expect(
      a.keys.makePrivate({ recoveryCode, confirmation: other }),
    ).rejects.toMatchObject({ problem: "not-confirmed" });
    expect((await a.service.keys())!.mode).toBe("managed");
  });

  it("opens with the recovery code and adds the device", async () => {
    const { server, a, recovery } = await privateAccount();
    const b = device(server, "B");
    expect(await b.keys.load()).toMatchObject({
      kind: "locked",
      reason: "new-device",
    });
    await expect(
      b.keys.unlockWithRecoveryCode((await codes()).recoveryCode),
    ).rejects.toMatchObject({ problem: "wrong-secret" });
    const status = open(
      await b.keys.unlockWithRecoveryCode(recovery.recoveryCode),
    );
    expect(status.cipher.keyId).toBe(a.stored().current!.keyId);
    expect(status.locks.find((lock) => lock.isThisDevice)).toMatchObject({
      name: "B",
      isAuthentic: true,
    });
    open(await b.restart().load());
  });

  it("opens with a passkey, also when the recovery code is lost", async () => {
    const { server, a } = await privateAccount();
    await a.keys.addPasskey(passkey(1));
    const b = device(server, "B");
    await expect(b.keys.unlockWithPasskey(passkey(2))).rejects.toMatchObject({
      problem: "wrong-secret",
    });
    open(await b.keys.unlockWithPasskey(passkey(1)));
    const fresh = await codes();
    const status = open(await b.keys.replaceRecoveryCode(fresh));
    expect(status.locks.filter(({ kind }) => kind === "recovery")).toHaveLength(
      1,
    );
    open(
      await device(server, "C").keys.unlockWithRecoveryCode(fresh.recoveryCode),
    );
  });

  it("opens with the recovery code when every device and passkey is lost", async () => {
    const { server, a, recovery } = await privateAccount();
    const status = open(await a.keys.addPasskey(passkey(1)));
    const lock = status.locks.find(({ kind }) => kind === "passkey")!;
    await a.keys.removePasskey(lock.id);
    const b = device(server, "B");
    await expect(b.keys.unlockWithPasskey(passkey(1))).rejects.toThrow(
      AccountKeyError,
    );
    open(await b.keys.unlockWithRecoveryCode(recovery.recoveryCode));
    await expect(
      a.keys.removePasskey(a.stored().device.id),
    ).rejects.toMatchObject({ problem: "not-removable" });
  });

  it("replaces the lock of the same passkey", async () => {
    const { a } = await privateAccount();
    await a.keys.addPasskey(passkey(1));
    const { locks } = open(await a.keys.addPasskey(passkey(3)));
    expect(locks.filter(({ kind }) => kind === "passkey")).toHaveLength(1);
  });

  it("adds the device's lock later when that failed", async () => {
    const { server, recovery } = await privateAccount();
    const b = device(server, "B");
    server.before = (method) => {
      if (method === "addLock") throw new SyncError("offline");
    };
    open(await b.keys.unlockWithRecoveryCode(recovery.recoveryCode));
    expect((await b.service.keys())!.locks).toHaveLength(2);
    server.before = undefined;
    await b.restart().load();
    expect((await b.service.keys())!.locks).toHaveLength(3);
    expect(b.stored().needsLock).toBeUndefined();
  });

  it("goes back to managed with the same key", async () => {
    const { server, a, recovery } = await privateAccount();
    const b = device(server, "B");
    const { cipher } = open(
      await b.keys.unlockWithRecoveryCode(recovery.recoveryCode),
    );
    expect(open(await a.keys.makeManaged())).toMatchObject({
      mode: "managed",
      locks: [],
    });
    expect(open(await b.keys.load())).toMatchObject({
      mode: "managed",
      cipher: { keyId: cipher.keyId },
    });
    open(await device(server, "C").keys.load());
  });

  it("stays private when turning it off did not arrive", async () => {
    const { server, a } = await privateAccount();
    server.before = (method) => {
      if (method === "setKeys") throw new SyncError("offline");
    };
    await expect(a.keys.makeManaged()).rejects.toMatchObject({
      reason: "offline",
    });
    server.before = undefined;
    expect(open(await a.restart().load()).mode).toBe("private");
  });
});

describe("unlocking by another device", () => {
  it("passes the key on with the right code only", async () => {
    const { server, a } = await privateAccount();
    const b = device(server, "B");
    const { id, code } = await b.keys.requestUnlock();
    expect(code).toMatch(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
    expect(await b.keys.unlockAnswer(id)).toBe("waiting");
    const [request] = await a.service.unlockRequests();
    expect(JSON.stringify(request)).not.toContain(code);
    const wrong = code.startsWith("0")
      ? `1${code.slice(1)}`
      : `0${code.slice(1)}`;
    await expect(a.keys.allowUnlock(request!, wrong)).rejects.toMatchObject({
      problem: "wrong-code",
    });
    expect(await b.keys.unlockAnswer(id)).toBe("waiting");
    await a.keys.allowUnlock(request!, code.toLowerCase());
    expect(open(await b.keys.unlockAnswer(id)).cipher.keyId).toBe(
      a.stored().current!.keyId,
    );
    expect(await b.keys.unlockAnswer(id)).toBe("expired");
  });

  it("notices a request the service changed", async () => {
    const { server, a } = await privateAccount();
    const b = device(server, "B");
    const { code } = await b.keys.requestUnlock();
    const [request] = await a.service.unlockRequests();
    const attacker = device(server, "X");
    await attacker.keys.load();
    for (const changed of [
      { ...request!, publicKey: attacker.stored().device.publicKey },
      { ...request!, name: "My laptop" },
      { ...request!, id: "AAAAAAAAAAAAAAAAAAAAAA" },
    ])
      await expect(a.keys.allowUnlock(changed, code)).rejects.toMatchObject({
        problem: "wrong-code",
      });
  });

  it("does not take a key from someone without the code", async () => {
    const { server } = await privateAccount();
    const b = device(server, "B");
    const { id } = await b.keys.requestUnlock();
    await server.connect().answerUnlock(id, toBase64Url(utf8("made up")));
    expect(await b.keys.unlockAnswer(id)).toBe("invalid");
    expect(await b.keys.load()).toMatchObject({ kind: "locked" });
  });

  it("can be refused", async () => {
    const { server, a } = await privateAccount();
    const b = device(server, "B");
    const { id } = await b.keys.requestUnlock();
    await a.keys.refuseUnlock({ id });
    expect(await b.keys.unlockAnswer(id)).toBe("refused");
  });
});

describe("replacing the key", () => {
  async function three() {
    const account = await privateAccount();
    const b = device(account.server, "B");
    const lost = device(account.server, "Lost");
    await b.keys.unlockWithRecoveryCode(account.recovery.recoveryCode);
    await lost.keys.unlockWithRecoveryCode(account.recovery.recoveryCode);
    return { ...account, b, lost };
  }

  it("shuts out one device and leaves the others open", async () => {
    const { a, b, lost, recovery } = await three();
    const old = a.stored().current!.keyId;
    const fresh = await codes();
    const { cipher } = open(
      await a.keys.replaceKey({
        ...fresh,
        withoutLocks: [lost.stored().device.id],
      }),
    );
    expect(cipher.keyId).not.toBe(old);
    expect(open(await b.keys.load()).cipher.keyId).toBe(cipher.keyId);
    expect(await lost.keys.load()).toMatchObject({
      kind: "locked",
      reason: "replaced",
    });
    await expect(
      lost.keys.unlockWithRecoveryCode(recovery.recoveryCode),
    ).rejects.toMatchObject({ problem: "wrong-secret" });
  });

  it("does not pass the new key to a lock the service made up", async () => {
    const { server, a } = await three();
    const spy = device(server, "Spy");
    await spy.keys.load();
    const real = (await a.service.keys())!.locks.find(
      ({ id }) => id === a.stored().device.id,
    )!;
    const { keyId } = (await a.service.keys())!;
    await server.connect().addLock(keyId, { ...real, id: "spy" });
    const listed = open(await a.keys.load()).locks;
    expect(listed.find(({ id }) => id === "spy")?.isAuthentic).toBe(false);
    const status = open(await a.keys.replaceKey(await codes()));
    expect(status.locks.some(({ id }) => id === "spy")).toBe(false);
  });

  it("notices a renamed lock", async () => {
    const { server, a } = await three();
    await forge(server, (state) => {
      state.locks[1]!.name = "Trust me";
    });
    const { locks } = open(await a.keys.load());
    expect(locks[1]!.isAuthentic).toBe(false);
  });

  it("goes on after stopping between the key and the content", async () => {
    const { server, a, b } = await three();
    const before = open(await a.keys.load()).cipher;
    await a.service.putSettings({
      theme: {
        value: await before.seal("setting/theme", utf8("dark")),
        changedAt: 1,
        deviceId: "a",
        keyId: before.keyId,
      },
    });
    const fresh = await codes();
    // The reply gets lost and Pine stops.
    server.after = (method) => {
      if (method !== "setKeys") return;
      server.before = () => {
        throw new SyncError("offline");
      };
      throw new SyncError("offline");
    };
    await expect(a.keys.replaceKey(fresh)).rejects.toThrow("offline");
    server.before = undefined;
    server.after = undefined;

    const again = a.restart();
    const after = open(await again.load()).cipher;
    expect(after.keyId).not.toBe(before.keyId);
    // The device that began, one that followed, and one that is new can all
    // read what still has the old key.
    await b.keys.load();
    const c = device(server, "C");
    await c.keys.unlockWithRecoveryCode(fresh.recoveryCode);
    const { items } = await a.service.settings();
    for (const keys of [again, b.keys, c.keys]) {
      const older = await keys.olderCipher(items.theme!.keyId);
      const value = await older!.unseal("setting/theme", items.theme!.value!);
      expect(new TextDecoder().decode(value)).toBe("dark");
    }
    // A second replacement brings the oldest key along, too.
    await again.replaceKey(await codes());
    await b.keys.load();
    expect(await b.keys.olderCipher(before.keyId)).toBeDefined();
    await expect(again.makeManaged()).rejects.toMatchObject({
      problem: "unfinished",
    });

    await b.keys.forget(before.keyId);
    await b.keys.load();
    expect(await b.keys.olderCipher(before.keyId)).toBeUndefined();
  });

  it("brings every earlier key along while it cannot see what needs them", async () => {
    const { server, a, b } = await three();
    const first = open(await a.keys.load()).cipher;
    await a.service.createWorkspace({
      id: "w",
      keyId: first.keyId,
      info: await first.seal("workspace/w/info", utf8("Notes")),
    });
    server.before = (method) => {
      if (method === "workspaces") throw new SyncError("not-allowed");
    };
    for (let times = 0; times < 2; times += 1) {
      await a.keys.replaceKey(await codes());
      await b.keys.load();
    }
    for (const { keys } of [a, b])
      expect(await keys.olderCipher(first.keyId)).toBeDefined();
    await expect(a.keys.makeManaged()).rejects.toMatchObject({
      problem: "unfinished",
    });
  });

  it("changes nothing when it stops before the key arrives", async () => {
    const { server, a, b, recovery } = await three();
    const { keyId } = (await a.service.keys())!;
    server.before = (method) => {
      if (method === "setKeys") throw new SyncError("offline");
    };
    await expect(a.keys.replaceKey(await codes())).rejects.toThrow("offline");
    server.before = undefined;
    expect(open(await a.restart().load()).cipher.keyId).toBe(keyId);
    open(await b.keys.load());
    open(
      await device(server, "C").keys.unlockWithRecoveryCode(
        recovery.recoveryCode,
      ),
    );
  });

  it("lets only one of two devices win", async () => {
    const { server, a, b } = await three();
    server.before = async (method) => {
      if (method !== "setKeys") return;
      server.before = undefined;
      await b.keys.replaceKey(await codes());
    };
    await expect(a.keys.replaceKey(await codes())).rejects.toMatchObject({
      reason: "rejected",
    });
    expect(open(await a.keys.load()).cipher.keyId).toBe(
      b.stored().current!.keyId,
    );
  });
});

describe("a service that lies", () => {
  it("cannot replace a private key with one it knows", async () => {
    const { server, a } = await privateAccount();
    const key = generateAccountKey();
    const keyId = await accountKeyId(key);
    await forge(server, (state) => {
      state.keyId = keyId;
      state.mode = "managed";
      state.key = toBase64Url(key);
      state.locks = [];
    });
    expect(await a.keys.load()).toEqual({
      kind: "untrusted",
      reason: "exposed",
    });
    expect(open(await a.keys.trustService()).mode).toBe("managed");
  });

  it("cannot make up a successor", async () => {
    const { server, a } = await privateAccount();
    const other = new MemorySyncServer();
    const evil = device(other, "Evil");
    await evil.keys.create();
    await evil.keys.makePrivate(await codes());
    const made = (await evil.service.keys())!;
    await forge(server, (state) => {
      const locks: KeyLock[] = made.locks.map((lock) => ({ ...lock }));
      locks[0]!.id = a.stored().device.id;
      Object.assign(state, { keyId: made.keyId, locks });
    });
    expect(await a.keys.load()).toMatchObject({
      kind: "locked",
      reason: "replaced",
    });
  });

  it("cannot call a key private that it has had", async () => {
    const { a } = await privateAccount();
    const before = (await a.service.keys())!;
    await a.keys.makeManaged();
    const keys = new AccountKeys({
      service: { ...a.service, keys: async () => before },
      deviceName: "A",
      store: { read: async () => a.stored(), write: async () => undefined },
    });
    expect(await keys.load()).toEqual({
      kind: "untrusted",
      reason: "exposed",
    });
  });

  it("cannot make a device start over", async () => {
    const { a } = await privateAccount();
    const keys = new AccountKeys({
      service: new MemorySyncServer().connect(),
      deviceName: "A",
      store: { read: async () => a.stored(), write: async () => undefined },
    });
    const missing = { kind: "untrusted", reason: "missing" };
    expect(await keys.load()).toEqual(missing);
    expect(await keys.create()).toEqual(missing);
  });
});

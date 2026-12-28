import { describe, expect, it } from "vitest";
import { type KeyLock, SyncError, type SyncEvent } from "..";
import { MemorySyncServer } from "../testing";

const lock = (id: string, kind: KeyLock["kind"] = "device"): KeyLock => ({
  id,
  kind,
  name: id,
  data: "x",
  createdAt: 1,
});
const file = (key: string, chunks: string[], meta = "m") => ({
  key,
  file: { key, meta, chunks },
});

async function managed(
  options?: ConstructorParameters<typeof MemorySyncServer>[0],
) {
  const server = new MemorySyncServer(options);
  const service = server.connect();
  await service.setKeys(
    { keyId: "k1", mode: "managed", key: "secret", locks: [] },
    undefined,
  );
  return { server, service };
}

async function withWorkspace(
  options?: ConstructorParameters<typeof MemorySyncServer>[0],
) {
  const made = await managed(options);
  await made.service.createWorkspace({ id: "w", keyId: "k1", info: "i" });
  return made;
}

describe("MemorySyncServer", () => {
  it("replaces keys only from the current one", async () => {
    const { service } = await managed();
    const next = {
      keyId: "k2",
      mode: "private" as const,
      locks: [lock("a"), lock("b", "recovery")],
    };
    await expect(service.setKeys(next, undefined)).rejects.toMatchObject({
      reason: "rejected",
      message: "key_changed",
    });
    await service.setKeys(next, "k1");
    expect((await service.keys())?.key).toBeUndefined();
    await expect(service.removeLock("k2", "a")).rejects.toThrow(SyncError);
    await expect(service.addLock("k1", lock("c"))).rejects.toThrow(SyncError);
    await expect(
      service.createWorkspace({ id: "w", keyId: "k1", info: "" }),
    ).rejects.toThrow("key_changed");
  });

  it("commits at the head and says when it moved", async () => {
    const { service } = await withWorkspace();
    expect(await service.commit("w", 0, [file("a", ["c1"])])).toEqual({
      kind: "missing-chunks",
      chunks: ["c1"],
    });
    expect((await service.changes("w", 0)).head).toBe(0);
    await service.uploadChunks("w", [{ id: "c1", data: new Uint8Array(3) }]);
    expect(await service.missingChunks("w", ["c1", "c2"])).toEqual(["c2"]);
    expect(await service.commit("w", 0, [file("a", ["c1"])])).toEqual({
      kind: "committed",
      head: 1,
    });
    expect(await service.commit("w", 0, [file("b", [])])).toEqual({
      kind: "behind",
      head: 1,
    });
    await service.commit("w", 1, [{ key: "a", file: null }, file("b", [])]);
    expect(await service.changes("w", 1)).toEqual({
      head: 2,
      isComplete: false,
      changes: [{ key: "a", file: null }, file("b", [])],
    });
    expect(await service.changes("w", 0)).toEqual({
      head: 2,
      isComplete: true,
      changes: [file("b", [])],
    });
  });

  it("refuses what does not fit and still lets files go", async () => {
    const { server, service } = await withWorkspace({ limit: 5 });
    await service.uploadChunks("w", [
      { id: "c1", data: new Uint8Array(4) },
      { id: "c2", data: new Uint8Array(4) },
    ]);
    await service.commit("w", 0, [file("a", ["c1"])]);
    expect(await service.commit("w", 1, [file("b", ["c2"])])).toEqual({
      kind: "full",
      bytes: 8,
      limit: 5,
    });
    server.limit = 1;
    expect(
      await service.commit("w", 1, [{ key: "a", file: null }]),
    ).toMatchObject({ kind: "committed" });
    expect(await service.usage()).toEqual({ bytes: 0, limit: 1 });
  });

  it("merges settings by time, then by device", async () => {
    const { service } = await managed({ now: () => 100 });
    const item = (value: string, changedAt: number, deviceId: string) => ({
      a: { value, changedAt, deviceId, keyId: "k1" },
    });
    await service.putSettings(item("1", 50, "b"));
    await service.putSettings(item("2", 40, "c"));
    await service.putSettings(item("3", 50, "a"));
    expect((await service.settings()).items.a?.value).toBe("1");
    await service.putSettings(item("4", 50, "c"));
    const outcome = await service.putSettings(item("5", 999, "a"));
    expect(outcome.items.a).toMatchObject({ value: "5", changedAt: 100 });
    expect(outcome.revision).toBe(3);
  });

  it("lets a setting under the current key replace an older one's", async () => {
    const { service } = await managed({ now: () => 100 });
    const item = (keyId: string, changedAt: number) => ({
      a: { value: keyId, changedAt, deviceId: "d", keyId },
    });
    await service.putSettings(item("k1", 50));
    await service.setKeys(
      { keyId: "k2", mode: "managed", key: "other", locks: [] },
      "k1",
    );
    await expect(service.putSettings(item("k1", 60))).rejects.toThrow(
      "key_changed",
    );
    const { items } = await service.putSettings(item("k2", 50));
    expect(items.a?.value).toBe("k2");
  });

  it("forgets unlock requests after 15 minutes", async () => {
    let now = 0;
    const { service } = await managed({ now: () => now });
    const request = { id: "r", name: "n", publicKey: "p" };
    await service.requestUnlock(request);
    expect(await service.unlockAnswer("r")).toBeUndefined();
    await service.answerUnlock("r", null);
    expect(await service.unlockAnswer("r")).toBeNull();
    expect(await service.unlockRequests()).toEqual([]);
    now = 15 * 60_000;
    await expect(service.unlockAnswer("r")).rejects.toThrow("not_found");
  });

  it("sweeps chunks a day after upload and 30 days after replacement", async () => {
    let now = 0;
    const { server, service } = await withWorkspace({ now: () => now });
    const data = new Uint8Array(1);
    await service.uploadChunks("w", [
      { id: "used", data },
      { id: "unused", data },
    ]);
    await service.commit("w", 0, [file("a", ["used"])]);
    await service.commit("w", 1, [{ key: "a", file: null }]);
    now = 24 * 60 * 60_000;
    server.sweep();
    expect(await service.missingChunks("w", ["used", "unused"])).toEqual([
      "unused",
    ]);
    now *= 30;
    server.sweep();
    expect(await service.missingChunks("w", ["used"])).toEqual(["used"]);
  });

  it("tells every device, and can fail before or after the fact", async () => {
    const { server, service } = await withWorkspace();
    const events: SyncEvent[] = [];
    const stop = server.connect().listen((event) => events.push(event));
    await service.commit("w", 0, [file("a", [])]);
    await Promise.resolve();
    expect(events).toEqual([{ type: "workspace", id: "w", head: 1 }]);
    stop();
    server.after = () => {
      throw new SyncError("offline");
    };
    await expect(service.commit("w", 1, [file("b", [])])).rejects.toThrow(
      "offline",
    );
    server.after = undefined;
    expect((await service.changes("w", 0)).head).toBe(2);
    expect(events).toHaveLength(1);
  });
});

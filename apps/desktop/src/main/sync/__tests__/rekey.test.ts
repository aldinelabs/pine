import { describe, expect, it } from "vitest";
import {
  createAccountCipher,
  generateAccountKey,
  successorWorkspaceId,
  SyncError,
  type AccountCipher,
  type FileMeta,
  type SyncService,
} from "@pine/account-sync";
import { MemorySyncServer } from "@pine/account-sync/testing";
import { moveWorkspace, rekeySettings } from "../rekey";
import { openSetting, sealSetting } from "../settingsSync";
import { FakeCloud, fakeCipher } from "./fakes";

const before = fakeCipher("key-1");
const after = fakeCipher("key-2");
const encode = (value: string) => new TextEncoder().encode(value);
const decode = (value: Uint8Array) => new TextDecoder().decode(value);

async function filled(files: Record<string, string>) {
  const cloud = new FakeCloud();
  const service = cloud.connect();
  await service.createWorkspace({
    id: "old",
    keyId: "key-1",
    info: await before.seal("workspace/old/info", encode("{}")),
  });
  const changes = [];
  for (const [path, content] of Object.entries(files)) {
    const chunk = await before.chunkId("old", encode(content));
    await service.uploadChunks("old", [
      {
        id: chunk,
        data: await before.sealChunk("old", chunk, encode(content)),
      },
    ]);
    const key = await before.fileKey("old", path);
    const meta: FileMeta = { path, size: content.length, mtimeMs: 1, hash: "" };
    changes.push({
      key,
      file: {
        key,
        meta: await before.seal(
          `workspace/old/file/${key}`,
          encode(JSON.stringify(meta)),
        ),
        chunks: [chunk],
      },
    });
  }
  await service.commit("old", 0, changes);
  const [old] = await service.workspaces();
  return { cloud, service, old };
}

async function read(cloud: FakeCloud, id: string) {
  const stored = cloud.workspaces.get(id);
  const files: Record<string, string> = {};
  for (const [key, file] of stored?.files ?? []) {
    const meta = JSON.parse(
      decode(await after.unseal(`workspace/${id}/file/${key}`, file.meta)),
    ) as FileMeta;
    let content = "";
    for (const chunk of file.chunks)
      content += decode(
        await after.unsealChunk(
          id,
          chunk,
          stored?.chunks.get(chunk) ?? new Uint8Array(),
        ),
      );
    files[meta.path] = content;
  }
  return files;
}

describe("replacing the account key", () => {
  it("moves every file to the new key", async () => {
    const files = { "f/a.txt": "one", "f/b.txt": "two", "f/c.txt": "one" };
    const { cloud, service, old } = await filled(files);
    expect(await moveWorkspace(old, { service, before, after })).toBe(true);
    const id = await successorWorkspaceId("key-2", "old");
    expect([...cloud.workspaces.keys()]).toEqual([id]);
    expect(await read(cloud, id)).toEqual(files);
    expect(cloud.workspaces.get(id)?.keyId).toBe("key-2");
  });

  it("leaves the old workspace to a device that may delete it", async () => {
    const files = { "f/a.txt": "one" };
    const { cloud, service, old } = await filled(files);
    const limited = new Proxy(service, {
      get: (target, name: keyof SyncService) =>
        name === "deleteWorkspace"
          ? () => Promise.reject(new SyncError("not-allowed"))
          : target[name],
    });
    expect(await moveWorkspace(old, { service: limited, before, after })).toBe(
      false,
    );
    expect(cloud.workspaces.has("old")).toBe(true);
    expect(await moveWorkspace(old, { service, before, after })).toBe(true);
    const id = await successorWorkspaceId("key-2", "old");
    expect([...cloud.workspaces.keys()]).toEqual([id]);
    expect(await read(cloud, id)).toEqual(files);
  });

  it("seals settings again as the same change", async () => {
    const cloud = new FakeCloud();
    const service = cloud.connect();
    cloud.settings.items = {
      a: {
        value: await sealSetting(before, "a", "dark"),
        changedAt: 10,
        deviceId: "pc",
        keyId: "key-1",
      },
      b: { value: null, changedAt: 10, deviceId: "mac", keyId: "key-1" },
    };
    await rekeySettings(service, before, after);
    const { a, b } = cloud.settings.items;
    expect(await openSetting(after, "a", a.value ?? "")).toBe("dark");
    expect(a).toMatchObject({
      keyId: "key-2",
      changedAt: 10,
      deviceId: "pc",
    });
    expect(b).toMatchObject({ value: null, keyId: "key-2" });
  });
});

describe("several devices at once", () => {
  const SIZE = 13 * 1024 * 1024;

  async function put(
    service: SyncService,
    cipher: AccountCipher,
    id: string,
    files: Record<string, string | null>,
  ) {
    const { head } = await service.changes(id, 0);
    const changes = [];
    for (const [path, content] of Object.entries(files)) {
      const key = await cipher.fileKey(id, path);
      if (content === null) {
        changes.push({ key, file: null });
        continue;
      }
      const chunk = await cipher.chunkId(id, encode(content));
      const data = await cipher.sealChunk(id, chunk, encode(content));
      await service.uploadChunks(id, [{ id: chunk, data }]);
      // Said to be large, so that every file is a commit of its own.
      const meta: FileMeta = { path, size: SIZE, mtimeMs: 1, hash: content };
      const sealed = await cipher.seal(
        `workspace/${id}/file/${key}`,
        encode(JSON.stringify(meta)),
      );
      changes.push({ key, file: { key, meta: sealed, chunks: [chunk] } });
    }
    return service.commit(id, head, changes);
  }

  async function contents(
    service: SyncService,
    cipher: AccountCipher,
    id: string,
  ) {
    const files: Record<string, string> = {};
    for (const { key, file } of (await service.changes(id, 0)).changes) {
      if (!file) continue;
      const meta = JSON.parse(
        decode(await cipher.unseal(`workspace/${id}/file/${key}`, file.meta)),
      ) as FileMeta;
      const [{ data }] = await service.downloadChunks(id, file.chunks);
      files[meta.path] = decode(
        await cipher.unsealChunk(id, file.chunks[0], data),
      );
    }
    return files;
  }

  /** The same sequence for the same seed. */
  function dice(seed: number) {
    let state = seed + 1;
    return (sides: number) => {
      state = (Math.imul(state, 48_271) >>> 0) % 2_147_483_647;
      return state % sides;
    };
  }

  it("neither loses a file nor brings a deleted one back", async () => {
    let takenOver = 0;
    for (let seed = 0; seed < 150; seed += 1) {
      const roll = dice(seed * 7_919);
      const server = new MemorySyncServer();
      const service = server.connect();
      const first = await createAccountCipher(generateAccountKey());
      const second = await createAccountCipher(generateAccountKey());
      const managed = { mode: "managed" as const, key: "any", locks: [] };
      await service.setKeys({ keyId: first.keyId, ...managed }, undefined);
      const info = await first.seal("workspace/old/info", encode("{}"));
      await service.createWorkspace({ id: "old", keyId: first.keyId, info });
      const files: Record<string, string> = {};
      for (let index = 0; index < 6; index += 1)
        files[index % 2 ? `f/${index}` : `pine/sessions/s/${index}`] =
          `content ${index % 4}`;
      await put(service, first, "old", files);
      await service.setKeys({ keyId: second.keyId, ...managed }, first.keyId);
      const [old] = await service.workspaces();
      const id = await successorWorkspaceId(second.keyId, "old");

      // One of the devices often loses its connection on the way.
      const lost = roll(2) ? roll(30) : Infinity;
      const pause = async (slowness: number) => {
        for (let turns = roll(4) * slowness; turns > 0; turns -= 1)
          await new Promise((resolve) => setImmediate(resolve));
      };
      const device = (dropsAt: number) => {
        let calls = 0;
        // Some are so slow that the others finish in the meantime.
        const slowness = 1 + roll(3) * 12;
        const own = server.connect();
        return new Proxy(own, {
          get: (target, name: keyof SyncService) =>
            name === "listen"
              ? (listener: Parameters<SyncService["listen"]>[0]) =>
                  target.listen(listener)
              : async (...args: unknown[]) => {
                  await pause(slowness);
                  const call = target[name] as (
                    ...all: unknown[]
                  ) => Promise<unknown>;
                  const isLost = calls++ >= dropsAt;
                  if (isLost && roll(2)) throw new SyncError("offline");
                  const result = await call(...args);
                  await pause(slowness);
                  if (isLost) throw new SyncError("offline");
                  return result;
                },
        });
      };
      const move = (dropsAt: number) =>
        moveWorkspace(old, {
          service: device(dropsAt),
          before: first,
          after: second,
        }).catch((error: unknown) => {
          if (!(error instanceof SyncError) || error.reason !== "offline")
            throw error;
          takenOver += 1;
        });
      // Someone goes on working as soon as the old workspace is gone.
      const work = async () => {
        while ((await service.workspaces()).some((one) => one.id === "old"))
          await new Promise((resolve) => setImmediate(resolve));
        expect(await contents(service, second, id)).toEqual(files);
        const change = {
          "f/1": null,
          "f/3": "changed",
          "pine/sessions/s/0": null,
          "f/new": "new",
        };
        expect(await put(service, second, id, change)).toMatchObject({
          kind: "committed",
        });
      };
      await Promise.all([move(lost), move(Infinity), move(Infinity), work()]);

      const kept = Object.fromEntries(
        Object.entries(files).filter(
          ([name]) => name !== "f/1" && name !== "pine/sessions/s/0",
        ),
      );
      expect(await contents(service, second, id), `seed ${seed}`).toEqual({
        ...kept,
        "f/3": "changed",
        "f/new": "new",
      });
      expect((await service.workspaces()).map((one) => one.id)).toEqual([id]);
    }
    expect(takenOver).toBeGreaterThan(20);
  }, 60_000);

  it("shows that a large file is still on its way", async () => {
    const server = new MemorySyncServer();
    const service = server.connect();
    const managed = { mode: "managed" as const, key: "any", locks: [] };
    await service.setKeys({ keyId: "key-1", ...managed }, undefined);
    const info = await before.seal("workspace/old/info", encode("{}"));
    await service.createWorkspace({ id: "old", keyId: "key-1", info });
    const chunks: string[] = [];
    for (let index = 0; index < 8; index += 1) {
      const content = encode(`part ${index}`);
      const id = await before.chunkId("old", content);
      chunks.push(id);
      const data = await before.sealChunk("old", id, content);
      await service.uploadChunks("old", [{ id, data }]);
    }
    const key = await before.fileKey("old", "f/large");
    const meta = { path: "f/large", size: 8 * 4 * 1024 * 1024, mtimeMs: 1 };
    const sealed = await before.seal(
      `workspace/old/file/${key}`,
      encode(JSON.stringify(meta)),
    );
    const file = { key, meta: sealed, chunks };
    await service.commit("old", 0, [{ key, file }]);
    await service.setKeys({ keyId: "key-2", ...managed }, "key-1");
    const [old] = await service.workspaces();
    let now = 0;
    let updates = 0;
    server.before = (method) => {
      if (method === "uploadChunks") now += 3 * 60_000;
      if (method === "updateWorkspace") updates += 1;
    };
    await moveWorkspace(old, { service, before, after, now: () => now });
    // Three transfers, each longer than others should be left without news.
    expect(updates).toBe(3);
  });
});

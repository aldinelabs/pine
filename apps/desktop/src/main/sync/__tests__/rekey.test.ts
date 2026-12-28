import { describe, expect, it } from "vitest";
import type { FileMeta } from "@pine/account-sync";
import { rekeySettings, rekeyWorkspace } from "../rekey";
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
    await rekeyWorkspace(service, before, after, old, "new");
    expect(await read(cloud, "new")).toEqual(files);
    expect(cloud.workspaces.get("new")?.keyId).toBe("key-2");
  });

  it("goes on where it stopped", async () => {
    const files = { "f/a.txt": "one", "f/b.txt": "two" };
    const { cloud, service, old } = await filled(files);
    let commits = 0;
    const failing = {
      ...service,
      commit: async (...args: Parameters<typeof service.commit>) => {
        commits += 1;
        if (commits === 1) throw new Error("gone");
        return service.commit(...args);
      },
    };
    const link = new Proxy(service, {
      get: (target, name) =>
        name === "commit"
          ? failing.commit
          : target[name as keyof typeof service],
    });
    await expect(
      rekeyWorkspace(link, before, after, old, "new"),
    ).rejects.toThrow("gone");
    await rekeyWorkspace(link, before, after, old, "new");
    await rekeyWorkspace(link, before, after, old, "new");
    expect(await read(cloud, "new")).toEqual(files);
    expect(commits).toBe(2);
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

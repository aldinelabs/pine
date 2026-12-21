// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const safeStorageMock = vi.hoisted(() => ({
  decryptString: vi.fn((value: Buffer) =>
    value.toString("utf8").replace(/^encrypted:/u, ""),
  ),
  encryptString: vi.fn((value: string) =>
    Buffer.from(`encrypted:${value}`, "utf8"),
  ),
  isEncryptionAvailable: vi.fn(() => true),
}));

import { WebCredentials } from "../webCredentials";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true })),
  );
});

async function dataDirectory(): Promise<string> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "pine-web-service-"));
  temporaryDirectories.push(directory);
  return directory;
}

async function loaded(directory: string): Promise<WebCredentials> {
  const credentials = new WebCredentials(directory, safeStorageMock);
  await credentials.load();
  return credentials;
}

describe("WebCredentials", () => {
  beforeEach(() => {
    safeStorageMock.isEncryptionAvailable.mockReturnValue(true);
  });

  it("starts with Parallel and no key", async () => {
    const credentials = await loaded(await dataDirectory());
    expect(credentials.getService()).toBeUndefined();
    expect(credentials.status()).toEqual({
      provider: "parallel",
      configured: { parallel: false, tinyfish: false },
    });
  });

  it("stores a key encrypted and reloads it", async () => {
    const directory = await dataDirectory();
    const credentials = await loaded(directory);
    await credentials.setService({
      provider: "parallel",
      apiKey: "  parallel-secret  ",
    });
    expect(
      await readFile(path.join(directory, "parallel-api-key"), "utf8"),
    ).not.toContain("parallel-secret");
    expect((await loaded(directory)).getService()).toEqual({
      provider: "parallel",
      apiKey: "parallel-secret",
    });
  });

  it("keeps someone with a key from Pine 0.30 on TinyFish", async () => {
    const directory = await dataDirectory();
    await writeFile(
      path.join(directory, "tinyfish-api-key"),
      Buffer.from("encrypted:old-key").toString("base64"),
    );
    expect((await loaded(directory)).getService()).toEqual({
      provider: "tinyfish",
      apiKey: "old-key",
    });
  });

  it("switches between services, each with its own key", async () => {
    const directory = await dataDirectory();
    const credentials = await loaded(directory);
    await credentials.setService({ provider: "tinyfish", apiKey: "fish" });
    await expect(
      credentials.setService({ provider: "parallel" }),
    ).rejects.toThrow("no API key");
    expect(credentials.status().provider).toBe("tinyfish");
    await credentials.setService({ provider: "parallel", apiKey: "para" });
    await credentials.setService({ provider: "tinyfish" });
    expect((await loaded(directory)).getService()).toEqual({
      provider: "tinyfish",
      apiKey: "fish",
    });
  });

  it("can be told to use Octavo, and keeps the keys for later", async () => {
    const directory = await dataDirectory();
    const credentials = await loaded(directory);
    await credentials.setService({ provider: "parallel", apiKey: "para" });
    await expect(
      credentials.setService({ provider: "octavo", apiKey: "key" }),
    ).rejects.toThrow("takes no API key");
    await credentials.setService({ provider: "octavo" });
    const again = await loaded(directory);
    expect(again.getService()).toBeUndefined();
    expect(again.status()).toEqual({
      provider: "octavo",
      configured: { parallel: true, tinyfish: false },
    });
    await again.setService({ provider: "parallel" });
    expect(again.getService()).toEqual({
      provider: "parallel",
      apiKey: "para",
    });
  });

  it("refuses to write a key when OS secure storage is unavailable", async () => {
    safeStorageMock.isEncryptionAvailable.mockReturnValue(false);
    const credentials = await loaded(await dataDirectory());
    await expect(
      credentials.setService({ provider: "parallel", apiKey: "secret" }),
    ).rejects.toThrow("secure credential store is unavailable");
  });
});

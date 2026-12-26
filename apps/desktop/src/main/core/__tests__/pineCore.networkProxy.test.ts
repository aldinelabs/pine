// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { writeNetworkProxySettings } from "../../../agent/pineSettings";
import { applyNetworkProxy } from "../../../agent/networkProxy";
import { DEFAULT_NETWORK_PROXY_SETTINGS } from "../../../shared/networkProxy";
import type { PineHost } from "../host";
import { PineCore } from "../pineCore";

const settings = {
  mode: "manual" as const,
  url: "http://127.0.0.1:9",
  bypass: [],
};
let dataDirectory: string;
let core: PineCore | undefined;

afterEach(async () => {
  applyNetworkProxy({ ...settings, mode: "none" });
  await core?.stop();
  await rm(dataDirectory, { recursive: true, force: true });
});

it.each([
  { saved: settings, applied: settings },
  { saved: undefined, applied: DEFAULT_NETWORK_PROXY_SETTINGS },
])("applies $applied.mode before Pine's first request", async (each) => {
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-core-proxy-"));
  if (each.saved)
    await writeNetworkProxySettings(
      path.join(dataDirectory, "agent"),
      each.saved,
    );
  const calls: unknown[] = [];
  core = await PineCore.create({
    dataDirectory,
    logsDirectory: path.join(dataDirectory, "logs"),
    geoipDatabasePath: path.join(dataDirectory, "missing.mmdb.gz"),
    version: "0.0.0",
    runtime: {},
    fetch: () => {
      calls.push("fetch");
      return Promise.reject(new Error("offline"));
    },
    networkProxyChanged: (changed: unknown) => {
      calls.push(changed);
      return Promise.resolve();
    },
    createAgentProcess: () => {
      throw new Error("No agent is needed.");
    },
    credentialStorage: {
      isEncryptionAvailable: () => false,
      encryptString: (text: string) => Buffer.from(text),
      decryptString: (data: Buffer) => data.toString(),
    },
    renderer: { root: dataDirectory },
    fileActions: {},
    sendToClient: () => false,
    hasClient: () => false,
    libraryChanged: () => undefined,
  } as unknown as PineHost);
  await vi.waitFor(() => expect(calls).toContain("fetch"));
  expect(calls[0]).toEqual(each.applied);
});

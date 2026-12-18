// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { writeNetworkProxySettings } from "../../../agent/pineSettings";
import { applyNetworkProxy } from "../../../agent/networkProxy";
import type { PineHost } from "../host";
import { PineCore } from "../pineCore";

const settings = { enabled: true, url: "http://127.0.0.1:9", bypass: [] };
let dataDirectory: string;
let core: PineCore | undefined;

afterEach(async () => {
  applyNetworkProxy({ ...settings, enabled: false });
  await core?.stop();
  await rm(dataDirectory, { recursive: true, force: true });
});

it("applies the saved proxy before Pine's first request", async () => {
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-core-proxy-"));
  await writeNetworkProxySettings(path.join(dataDirectory, "agent"), settings);
  const calls: string[] = [];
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
    networkProxyChanged: () => {
      calls.push("proxy");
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
    focusClient: () => false,
    libraryChanged: () => undefined,
  } as unknown as PineHost);
  await vi.waitFor(() => expect(calls).toContain("fetch"));
  expect(calls[0]).toBe("proxy");
});

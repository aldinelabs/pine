// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AutomationService } from "../../automation/service";
import type { PineHost } from "../host";
import { PineCore } from "../pineCore";

const selectModel = vi.fn(() => Promise.resolve({} as never));
const models: { id: string; providerId: string }[] = [];
let dataDirectory: string;
let core: PineCore;

beforeEach(async () => {
  models.length = 0;
  selectModel.mockClear();
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-core-model-"));
  core = await PineCore.create({
    dataDirectory,
    logsDirectory: path.join(dataDirectory, "logs"),
    geoipDatabasePath: path.join(dataDirectory, "missing.mmdb.gz"),
    version: "0.0.0",
    runtime: {},
    fetch: () => Promise.reject(new Error("offline")),
    networkProxyChanged: () => Promise.resolve(),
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
  vi.spyOn(core.agentHost, "getModelCatalog").mockImplementation(() =>
    Promise.resolve({ models, providers: [] } as never),
  );
  vi.spyOn(core.agentHost, "selectModel").mockImplementation(selectModel);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await core.stop();
  // Pine may still be writing its first files.
  await rm(dataDirectory, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 50,
  });
});

const pick = (providerId: string) =>
  (
    core as unknown as { automations: AutomationService }
  ).automations.options.agent.selectModel("session", {
    providerId,
    modelId: "m",
  });

it("runs an automation set to an old Octavo key's model on the default one", async () => {
  await pick("octavo");
  expect(selectModel).not.toHaveBeenCalled();
});

it("still picks any other model, and one of a user's own provider with that id", async () => {
  await pick("openai");
  models.push({ id: "m", providerId: "octavo" });
  await pick("octavo");
  expect(selectModel).toHaveBeenCalledTimes(2);
});

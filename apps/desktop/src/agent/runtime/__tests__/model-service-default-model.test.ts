import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  SettingsManager,
  type ModelRuntime,
} from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PineModelService } from "../model-service";
import {
  readPineAgentSettings,
  writeModelThinkingLevel,
} from "../../pineSettings";

vi.mock("../decisions-models", () => ({
  decisionsModelDescriptors: vi.fn(() => Promise.resolve([])),
}));
vi.mock("../../media/video-models", () => ({
  videoModelDescriptors: vi.fn(() => Promise.resolve([])),
}));

const MODELS = [
  { provider: "provider", id: "alpha" },
  { provider: "provider", id: "beta", reasoning: true },
];

let agentDir: string;
let service: PineModelService;

async function piDefault(): Promise<[string | undefined, string | undefined]> {
  const settings = SettingsManager.create(process.cwd(), agentDir, {
    projectTrusted: false,
  });
  await settings.reload();
  return [settings.getDefaultProvider(), settings.getDefaultModel()];
}

async function pickForNextSession(modelId: string): Promise<void> {
  const settings = SettingsManager.create(process.cwd(), agentDir, {
    projectTrusted: false,
  });
  settings.setDefaultModelAndProvider("provider", modelId);
  await settings.flush();
}

beforeEach(async () => {
  agentDir = await mkdtemp(path.join(os.tmpdir(), "pine-default-model-"));
  service = new PineModelService({
    emit: vi.fn(),
    getLiveSession: () => undefined,
    getLiveSessions: () => [],
    applyContextCompactionStrategy: vi.fn(),
  });
  vi.spyOn(service, "getModelRuntime").mockResolvedValue({
    getModels: () => [],
    getProviders: () => [],
    listCredentials: () => Promise.resolve([]),
    hasConfiguredAuth: () => true,
    getModel: (provider: string, id: string) =>
      MODELS.find((model) => model.provider === provider && model.id === id),
    getAvailable: (provider: string) =>
      Promise.resolve(MODELS.filter((model) => model.provider === provider)),
  } as unknown as ModelRuntime);
});

afterEach(async () => {
  await rm(agentDir, { recursive: true, force: true });
});

it("starts the next session on the default model once it is set", async () => {
  await pickForNextSession("alpha");

  await service.selectDefaultModel(agentDir, {
    providerId: "provider",
    modelId: "beta",
  });

  expect(await readPineAgentSettings(agentDir)).toMatchObject({
    defaultSessionModel: { providerId: "provider", modelId: "beta" },
  });
  expect(await piDefault()).toEqual(["provider", "beta"]);
  expect((await service.getModelCatalog(agentDir)).defaultSelection).toEqual({
    providerId: "provider",
    modelId: "beta",
  });
});

it("goes back to the default after a session started on another model", async () => {
  await service.selectDefaultModel(agentDir, {
    providerId: "provider",
    modelId: "beta",
  });
  await pickForNextSession("alpha");

  await service.restoreDefaultSessionModel(agentDir);

  expect(await piDefault()).toEqual(["provider", "beta"]);
});

it("restores the thinking level last picked for the default model", async () => {
  await service.selectDefaultModel(agentDir, {
    providerId: "provider",
    modelId: "beta",
  });
  await writeModelThinkingLevel(agentDir, "provider", "beta", "low");
  await pickForNextSession("alpha");

  await service.restoreDefaultSessionModel(agentDir);

  const settings = SettingsManager.create(process.cwd(), agentDir, {
    projectTrusted: false,
  });
  await settings.reload();
  expect(await piDefault()).toEqual(["provider", "beta"]);
  expect(settings.getDefaultThinkingLevel()).toBe("low");
  expect((await service.getModelCatalog(agentDir)).modelThinkingLevels).toEqual(
    { provider: { beta: "low" } },
  );
});

it("keeps the last pick once the default model is cleared", async () => {
  await service.selectDefaultModel(agentDir, {
    providerId: "provider",
    modelId: "beta",
  });
  await service.selectDefaultModel(agentDir, null);
  await pickForNextSession("alpha");

  await service.restoreDefaultSessionModel(agentDir);

  expect(
    (await readPineAgentSettings(agentDir)).defaultSessionModel,
  ).toBeUndefined();
  expect(await piDefault()).toEqual(["provider", "alpha"]);
  expect(
    (await service.getModelCatalog(agentDir)).defaultSelection,
  ).toBeUndefined();
});

it("rejects a model that does not exist", async () => {
  await expect(
    service.selectDefaultModel(agentDir, {
      providerId: "provider",
      modelId: "missing",
    }),
  ).rejects.toThrow("Model not found.");
});

describe("a pick in a running session", () => {
  function serviceWithLiveSession(): {
    service: PineModelService;
    setModel: ReturnType<typeof vi.fn>;
    setThinkingLevel: ReturnType<typeof vi.fn>;
  } {
    const setModel = vi.fn(() => Promise.resolve());
    const setThinkingLevel = vi.fn();
    const live = {
      session: {
        setModel,
        setThinkingLevel,
        settingsManager: { flush: vi.fn(() => Promise.resolve()) },
      },
    };
    const liveService = new PineModelService({
      emit: vi.fn(),
      getLiveSession: () => live as never,
      getLiveSessions: () => [],
      applyContextCompactionStrategy: vi.fn(),
    });
    vi.spyOn(liveService, "getModelRuntime").mockImplementation(() =>
      service.getModelRuntime(agentDir),
    );
    return { service: liveService, setModel, setThinkingLevel };
  }

  it("becomes the next session's model right away without a default", async () => {
    const {
      service: liveService,
      setModel,
      setThinkingLevel,
    } = serviceWithLiveSession();

    await liveService.selectModel(agentDir, "provider", "beta", "high", "s1");

    expect(setModel).toHaveBeenCalledWith(MODELS[1], { persist: true });
    expect(setThinkingLevel).toHaveBeenCalledWith("high", { persist: true });
  });

  it("leaves the default model in charge of new sessions", async () => {
    await service.selectDefaultModel(agentDir, {
      providerId: "provider",
      modelId: "alpha",
    });
    const {
      service: liveService,
      setModel,
      setThinkingLevel,
    } = serviceWithLiveSession();

    await liveService.selectModel(agentDir, "provider", "beta", "high", "s1");

    expect(setModel).toHaveBeenCalledWith(MODELS[1], { persist: false });
    expect(setThinkingLevel).toHaveBeenCalledWith("high", { persist: false });
  });

  it("leaves new sessions alone when an automation applies its model", async () => {
    const { service: liveService, setModel } = serviceWithLiveSession();

    await liveService.selectModel(
      agentDir,
      "provider",
      "beta",
      "high",
      "s1",
      true,
    );

    expect(setModel).toHaveBeenCalledWith(MODELS[1], { persist: false });
  });
});

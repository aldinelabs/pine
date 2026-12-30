import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MODEL_BACKPORTS,
  nativeMediaSupport,
  supportsFilesApi,
} from "../catalog";
import { ModelBackportSync } from "../sync";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-backports-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

async function createRuntime(modelsJson?: unknown) {
  const modelsPath = path.join(root, "models.json");
  if (modelsJson) await writeFile(modelsPath, JSON.stringify(modelsJson));
  return ModelRuntime.create({
    authPath: path.join(root, "auth.json"),
    modelsPath,
    modelsStorePath: path.join(root, "models-store.json"),
    refreshOnCreate: false,
  });
}

describe("ModelBackportSync", () => {
  it("lists a missing backport next to the provider's own models", async () => {
    const runtime = await createRuntime();
    const before = runtime.getAllModels("openai").map((model) => model.id);
    expect(before).not.toContain("gpt-next");

    const result = new ModelBackportSync(runtime, [
      {
        provider: "openai",
        id: "gpt-next",
        basedOn: "gpt-6.3-astra",
        overrides: { name: "GPT Next", contextWindow: 400_000 },
        media: { audio: true, video: true },
        source: "test",
      },
    ]).sync();

    expect(result.added).toEqual(["openai/gpt-next"]);
    const after = runtime.getAllModels("openai").map((model) => model.id);
    expect(after).toEqual([...before, "gpt-next"]);
    const predecessor = runtime.getModel("openai", "gpt-6.3-astra");
    expect(runtime.getModel("openai", "gpt-next")).toMatchObject({
      name: "GPT Next",
      contextWindow: 400_000,
      provider: "openai",
      api: "openai-responses",
      compat: predecessor?.compat,
      thinkingLevelMap: predecessor?.thinkingLevelMap,
    });
  });

  it("adds a ChatGPT sign-in backport without changing its auth", async () => {
    const runtime = await createRuntime();
    const before = runtime
      .getAllModels("openai-codex")
      .map((model) => model.id);
    const loginBefore = runtime.getProvider("openai-codex")?.auth;

    const result = new ModelBackportSync(runtime, [
      {
        provider: "openai-codex",
        id: "gpt-next",
        basedOn: "gpt-6.3-astra",
        overrides: { name: "GPT Next" },
        source: "test",
      },
    ]).sync();

    expect(result.added).toEqual(["openai-codex/gpt-next"]);
    const after = runtime.getAllModels("openai-codex").map((model) => model.id);
    expect(after).toEqual([...before, "gpt-next"]);
    const predecessor = runtime.getModel("openai-codex", "gpt-6.3-astra");
    expect(runtime.getModel("openai-codex", "gpt-next")).toMatchObject({
      api: "openai-codex-responses",
      baseUrl: predecessor?.baseUrl,
      compat: predecessor?.compat,
    });
    expect(runtime.hasConfiguredAuth("openai-codex")).toBe(false);
    expect(
      Object.keys(runtime.getProvider("openai-codex")?.auth ?? {}),
    ).toEqual(Object.keys(loginBefore ?? {}));
    expect(await runtime.getAvailable("openai-codex")).toEqual([]);
  });

  it("leaves gpt-6.3-astra to pi-ai and keeps its native media", async () => {
    const runtime = await createRuntime();

    const result = new ModelBackportSync(runtime).sync();

    expect(result).toEqual({
      added: [],
      upstream: [
        "openai/gpt-6.3-astra",
        "openai-codex/gpt-6.3-astra",
        "openrouter/openai/gpt-6.3-astra",
      ],
      skipped: [],
    });
    for (const provider of ["openai", "openai-codex", "openrouter"]) {
      expect(runtime.getRegisteredProviderConfig(provider)).toBeUndefined();
    }
    const openai = runtime.getModel("openai", "gpt-6.3-astra");
    expect(nativeMediaSupport(openai)).toMatchObject({
      audio: true,
      video: true,
    });
    expect(supportsFilesApi(openai)).toBe(true);
    const codex = runtime.getModel("openai-codex", "gpt-6.3-astra");
    expect(nativeMediaSupport(codex)).toMatchObject({
      audio: true,
      video: true,
    });
    expect(supportsFilesApi(codex)).toBe(false);
    expect(
      nativeMediaSupport(
        runtime.getModel("openrouter", "openai/gpt-6.3-astra"),
      ),
    ).toBeUndefined();
  });

  it("is idempotent and keeps models.json edits made after the first sync", async () => {
    const runtime = await createRuntime();
    const sync = new ModelBackportSync(runtime);
    sync.sync();
    await writeFile(
      path.join(root, "models.json"),
      JSON.stringify({
        providers: {
          openai: { models: [{ id: "my-finetune", api: "openai-responses" }] },
        },
      }),
    );
    await runtime.refresh({ allowNetwork: false });
    sync.sync();
    sync.sync();

    const ids = runtime.getAllModels("openai").map((model) => model.id);
    expect(ids).toContain("my-finetune");
    expect(ids.filter((id) => id === "gpt-6.3-astra")).toHaveLength(1);
  });

  it("retires a backport once the catalog lists the same id", async () => {
    const runtime = await createRuntime();
    const sync = new ModelBackportSync(runtime, [
      {
        provider: "openai",
        id: "gpt-6.2-astra",
        basedOn: "gpt-6-astra",
        overrides: { name: "Shadowed" },
        source: "test",
      },
    ]);

    const result = sync.sync();

    expect(result).toEqual({
      added: [],
      upstream: ["openai/gpt-6.2-astra"],
      skipped: [],
    });
    expect(runtime.getRegisteredProviderConfig("openai")).toBeUndefined();
    expect(runtime.getModel("openai", "gpt-6.2-astra")?.name).toBe(
      "GPT-6.2 Astra",
    );
  });

  it("skips a backport whose predecessor is gone", async () => {
    const runtime = await createRuntime();
    const result = new ModelBackportSync(runtime, [
      {
        provider: "openai",
        id: "gpt-next",
        basedOn: "gpt-missing",
        overrides: {},
        source: "test",
      },
    ]).sync();
    expect(result.skipped).toEqual(["openai/gpt-next"]);
    expect(runtime.getRegisteredProviderConfig("openai")).toBeUndefined();
  });

  it("declares every backport with a source", () => {
    for (const backport of MODEL_BACKPORTS) {
      expect(backport.source).toMatch(/^https:\/\//);
    }
  });
});

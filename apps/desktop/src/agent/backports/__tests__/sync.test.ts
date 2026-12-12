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
  it("lists gpt-6.3-astra next to the provider's own models", async () => {
    const runtime = await createRuntime();
    const before = runtime.getAllModels("openai").map((model) => model.id);
    expect(before).not.toContain("gpt-6.3-astra");

    const result = new ModelBackportSync(runtime).sync();

    expect(result.added).toContain("openai/gpt-6.3-astra");
    const after = runtime.getAllModels("openai").map((model) => model.id);
    expect(after).toEqual([...before, "gpt-6.3-astra"]);
    const model = runtime.getModel("openai", "gpt-6.3-astra");
    const predecessor = runtime.getModel("openai", "gpt-6.2-astra");
    expect(model).toMatchObject({
      name: "GPT-6.3 Astra",
      contextWindow: 400_000,
      provider: "openai",
      api: "openai-responses",
      compat: predecessor?.compat,
      thinkingLevelMap: predecessor?.thinkingLevelMap,
    });
    expect(nativeMediaSupport(model)).toEqual({ audio: true, video: true });
    expect(
      runtime.getModel("openrouter", "openai/gpt-6.3-astra"),
    ).toMatchObject({ api: "openai-completions", contextWindow: 1_050_000 });
  });

  it("lists gpt-6.3-astra for the ChatGPT sign-in without changing its auth", async () => {
    const runtime = await createRuntime();
    const before = runtime
      .getAllModels("openai-codex")
      .map((model) => model.id);
    const loginBefore = runtime.getProvider("openai-codex")?.auth;

    const result = new ModelBackportSync(runtime).sync();

    expect(result.added).toContain("openai-codex/gpt-6.3-astra");
    const after = runtime.getAllModels("openai-codex").map((model) => model.id);
    expect(after).toEqual([...before, "gpt-6.3-astra"]);
    const model = runtime.getModel("openai-codex", "gpt-6.3-astra");
    const predecessor = runtime.getModel("openai-codex", "gpt-6.2-astra");
    expect(model).toMatchObject({
      name: "GPT-6.3 Astra",
      contextWindow: 258_000,
      api: "openai-codex-responses",
      baseUrl: predecessor?.baseUrl,
      compat: predecessor?.compat,
    });
    expect(nativeMediaSupport(model)).toEqual({ audio: true, video: false });
    expect(supportsFilesApi(model)).toBe(false);
    expect(runtime.hasConfiguredAuth("openai-codex")).toBe(false);
    expect(
      Object.keys(runtime.getProvider("openai-codex")?.auth ?? {}),
    ).toEqual(Object.keys(loginBefore ?? {}));
    expect(await runtime.getAvailable("openai-codex")).toEqual([]);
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

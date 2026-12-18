import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelMetadataService } from "../modelMetadata";

function response(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status: 200,
  });
}

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-models-dev-"));
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(directory, { force: true, recursive: true });
});

describe("ModelMetadataService", () => {
  it("maps models.dev capabilities and limits", async () => {
    const fetchMetadata = vi.fn().mockResolvedValue(
      response({
        "openai/gpt-test": {
          id: "openai/gpt-test",
          limit: { context: 200_000, output: 32_000 },
          modalities: { input: ["text", "image"], output: ["text"] },
          name: "GPT Test",
          reasoning: true,
        },
      }),
    );
    const service = new ModelMetadataService(directory, fetchMetadata);

    await expect(
      service.lookup({ modelId: "gpt-test", providerId: "openai" }),
    ).resolves.toEqual({
      contextWindow: 200_000,
      maxTokens: 32_000,
      modelName: "GPT Test",
      sourceId: "openai/gpt-test",
      thinkingLevels: ["off", "low", "high", "max"],
      vision: true,
    });
    expect(fetchMetadata).toHaveBeenCalledOnce();
  });

  it("rejects ambiguous suffix matches", async () => {
    const service = new ModelMetadataService(
      directory,
      vi.fn().mockResolvedValue(
        response({
          "one/shared": { name: "One", reasoning: false },
          "two/shared": { name: "Two", reasoning: false },
        }),
      ),
    );

    await expect(service.lookup({ modelId: "shared" })).rejects.toThrow(
      "Multiple models.dev entries",
    );
  });

  it("keeps its copy and downloads again only for a model it lacks", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const hours = (count: number) =>
      vi.setSystemTime(Date.now() + count * 3_600_000);
    let models: object = { "openai/gpt-1": { name: "GPT-1" } };
    const fetchMetadata = vi.fn(() => Promise.resolve(response(models)));
    const nameOf = async (service: ModelMetadataService, modelId: string) =>
      (await service.lookup({ modelId })).modelName;
    const first = new ModelMetadataService(directory, fetchMetadata);
    expect(
      await Promise.all([nameOf(first, "gpt-1"), nameOf(first, "gpt-1")]),
    ).toEqual(["GPT-1", "GPT-1"]);
    expect(fetchMetadata).toHaveBeenCalledTimes(1);

    // A restart, much later: the saved copy still answers.
    hours(1_000);
    const second = new ModelMetadataService(directory, fetchMetadata);
    expect(await nameOf(second, "gpt-1")).toBe("GPT-1");
    expect(fetchMetadata).toHaveBeenCalledTimes(1);

    models = { ...models, "openai/gpt-2": { name: "GPT-2" } };
    expect(await nameOf(second, "gpt-2")).toBe("GPT-2");
    expect(fetchMetadata).toHaveBeenCalledTimes(2);

    // Another process finds the new copy on disk; a name no catalog has does
    // not download it again at once.
    expect(await nameOf(first, "gpt-2")).toBe("GPT-2");
    await expect(nameOf(first, "made up")).rejects.toThrow("No models.dev");
    expect(fetchMetadata).toHaveBeenCalledTimes(2);
    hours(7);
    await expect(nameOf(first, "made up")).rejects.toThrow("No models.dev");
    expect(fetchMetadata).toHaveBeenCalledTimes(3);
  });

  it("uses the copy it has while models.dev is out of reach", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const fetchMetadata = vi
      .fn()
      .mockResolvedValueOnce(response({ "openai/gpt-1": { name: "GPT-1" } }))
      .mockRejectedValue(new Error("offline"));
    const service = new ModelMetadataService(directory, fetchMetadata);
    await service.lookup({ modelId: "gpt-1" });
    vi.setSystemTime(Date.now() + 7 * 3_600_000);
    for (let attempt = 0; attempt < 2; attempt++)
      await expect(service.lookup({ modelId: "gpt-2" })).rejects.toThrow(
        "No models.dev",
      );
    expect(fetchMetadata).toHaveBeenCalledTimes(2);
    await expect(service.lookup({ modelId: "gpt-1" })).resolves.toMatchObject({
      modelName: "GPT-1",
    });
  });
});

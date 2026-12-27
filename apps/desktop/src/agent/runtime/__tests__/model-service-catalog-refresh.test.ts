import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PineModelService } from "../model-service";

let agentDir: string;
let service: PineModelService;
let release: () => void;
const requests: string[] = [];

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });
const savedCheck = async () =>
  (
    JSON.parse(
      await readFile(path.join(agentDir, "models-store.json"), "utf8"),
    ) as { openrouter: { checkedAt: number } }
  ).openrouter.checkedAt;

beforeEach(async () => {
  agentDir = await mkdtemp(path.join(os.tmpdir(), "pine-catalogs-"));
  requests.length = 0;
  await writeFile(
    path.join(agentDir, "auth.json"),
    JSON.stringify({ openrouter: { type: "api_key", key: "test" } }),
  );
  await writeFile(
    path.join(agentDir, "models-store.json"),
    JSON.stringify({
      openrouter: {
        models: [
          {
            id: "saved/model",
            name: "Saved Model",
            api: "openai-completions",
            provider: "openrouter",
            baseUrl: "https://openrouter.ai/api/v1",
            reasoning: false,
            input: ["text"],
            cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
            contextWindow: 100_000,
            maxTokens: 4_096,
          },
        ],
        checkedAt: 1,
      },
    }),
  );
  // Every catalog stays unanswered until the test lets it through.
  const held = new Promise<void>((resolve) => (release = resolve));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = input instanceof Request ? input.url : input.toString();
      requests.push(url);
      await held;
      return json(url.includes("pi.dev") ? { models: [] } : { data: [] });
    }),
  );
  service = new PineModelService({
    emit: vi.fn(),
    getLiveSession: () => undefined,
    getLiveSessions: () => [],
    applyContextCompactionStrategy: vi.fn(),
  });
});

afterEach(async () => {
  release();
  service.dispose();
  vi.unstubAllGlobals();
  await rm(agentDir, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 50,
  });
});

it("is ready on the saved catalogs while the online ones do not answer", async () => {
  const runtime = await service.getModelRuntime(agentDir);

  expect(runtime.getModel("openrouter", "saved/model")?.name).toBe(
    "Saved Model",
  );
  expect(await savedCheck()).toBe(1);

  // The refresh still happens, behind whoever is already using the models.
  await vi.waitFor(() =>
    expect(requests.some((url) => url.includes("/openrouter"))).toBe(true),
  );
  release();
  await vi.waitFor(async () => expect(await savedCheck()).toBeGreaterThan(1));
});

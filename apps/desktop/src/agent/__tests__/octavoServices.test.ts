// @vitest-environment node
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMediaGenerationToolDefinitions,
  type MediaGenerationToolOptions,
} from "../media/tools";
import { OctavoServices } from "../octavoServices";

const URL_BASE = "https://octavo.test/v1";
const entry = (id: string, output: string, more: object = {}) => ({
  id,
  name: `Fish ${id}`,
  architecture: {
    input_modalities: ["text", "image"],
    output_modalities: [output],
  },
  ...more,
});
const refusal = (code: string, status: number) =>
  Response.json({ error: { code, message: "No." } }, { status });

let directory: string;
let services: OctavoServices;
let options: MediaGenerationToolOptions;
let answers: Record<string, () => Response>;
const requests: {
  route: string;
  authorization: string | null;
  body: unknown;
}[] = [];

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "pine-octavo-services-"));
  requests.length = 0;
  answers = {
    "GET /models?output_modalities=image&test=true": () =>
      Response.json({
        data: [entry("image-1", "image", { notices: ["retains_data", 4] })],
      }),
    "GET /models?output_modalities=video&test=true": () =>
      Response.json({
        data: [entry("video-1", "video", { supported_durations: [4] })],
      }),
    // An Octavo that ignores the parameter answers with its chat models.
    "GET /models?output_modalities=decisions&test=true": () =>
      Response.json({ data: [{ id: "fish-1" }] }),
    "POST /images": () =>
      Response.json({
        data: [{ b64_json: "aW1n", media_type: "image/png" }],
        usage: { cost: 0.04 },
      }),
    "POST /videos": () =>
      Response.json({ id: "job-1", status: "pending" }, { status: 202 }),
    "GET /videos/job-1": () =>
      Response.json({ id: "job-1", status: "completed" }),
    "GET /videos/job-1/content?index=0": () =>
      new Response("mp4", { headers: { "content-type": "video/mp4" } }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit = {}) => {
      const route = `${init.method ?? "GET"} ${url.replace(URL_BASE, "")}`;
      requests.push({
        route,
        authorization: new Headers(init.headers).get("authorization"),
        body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
      });
      const answer = answers[route];
      return answer
        ? Promise.resolve(answer())
        : Promise.reject(new Error(`Unexpected request: ${route}`));
    }),
  );
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  services = new OctavoServices({
    octavoUrl: "https://octavo.test",
    accessToken: () => Promise.resolve("token"),
  });
  options = {
    activateMediaGeneration: vi.fn(),
    authorizeWrite: (target) => Promise.resolve(target),
    cwd: directory,
    getApprovalMode: () => "YOLO",
    getGate: () => null,
    outputDirectory: directory,
    videoAgentDir: directory,
    videoJobsDirectory: path.join(directory, "jobs"),
    resolveApiKey: () => Promise.reject(new Error("OpenRouter was asked")),
    octavo: () => services,
    imageModelSelection: () => ({
      modelId: "image-1",
      providerId: "octavo-account",
    }),
    videoModelSelection: () => ({
      modelId: "video-1",
      providerId: "octavo-account",
    }),
  };
});

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

const execute = (name: string, params: object) =>
  createMediaGenerationToolDefinitions(options)
    .find((tool) => tool.name === name)!
    .execute("call", params, undefined, vi.fn(), {} as never);

describe("Octavo's models beside chat", () => {
  it("lists each kind, and nothing from an Octavo that does not know kinds", async () => {
    await services.refresh();
    expect(services.models).toMatchObject({
      image: [
        {
          id: "image-1",
          name: "Fish image-1",
          providerId: "octavo-account",
          acceptsImageInput: true,
          notices: ["retains_data"],
        },
      ],
      video: [{ id: "video-1", supportedDurations: [4] }],
      decisions: [],
    });
    expect(services.models.video[0]).not.toHaveProperty("notices");
  });

  it("keeps Octavo's order, whose first model is the default", async () => {
    answers["GET /models?output_modalities=image&test=true"] = () =>
      Response.json({
        data: [
          entry("z", "image", { badge: "default" }),
          entry("a", "image", { badge: "new" }),
        ],
      });
    expect(await services.defaultModelId("image")).toBe("z");
    expect(await services.defaultModelId("decisions")).toBeUndefined();
    expect(services.models.image.map(({ id, tier }) => [id, tier])).toEqual([
      ["z", "default"],
      ["a", undefined],
    ]);
  });

  it("never takes a test model for the default", async () => {
    answers["GET /models?output_modalities=image&test=true"] = () =>
      Response.json({
        data: [entry("next", "image", { test: true }), entry("a", "image")],
      });
    expect(await services.defaultModelId("image")).toBe("a");
    expect(services.models.image.map(({ isTest }) => isTest)).toEqual([
      true,
      undefined,
    ]);
    expect(await services.replacementFor("image", "gone")).toBe("a");
  });

  it("keeps what it knows when a list cannot be read", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await services.refresh();
      answers["GET /models?output_modalities=image&test=true"] = () =>
        refusal("unavailable", 503);
      answers["GET /models?output_modalities=video&test=true"] = () =>
        Response.json({ data: [] });
      vi.setSystemTime(Date.now() + 60_000);
      await services.refresh();
    } finally {
      vi.useRealTimers();
    }
    expect(services.models.image).toHaveLength(1);
    expect(services.models.video).toEqual([]);
  });
});

describe("media tools with Octavo", () => {
  it("says that a test model's own limit is used up, and offers no purchase", async () => {
    answers["POST /images"] = () => refusal("model_limit_reached", 429);
    await expect(
      execute("generate_image", { prompt: "A fish", output_path: "a.png" }),
    ).rejects.toThrow(/own weekly limit .* Neither a larger plan nor/);
  });

  it("makes an image with the account's token", async () => {
    await execute("generate_image", { prompt: "A fish", output_path: "a.png" });
    expect(requests.at(-1)).toEqual({
      route: "POST /images",
      authorization: "Bearer token",
      body: { model: "image-1", prompt: "A fish" },
    });
    expect(await readFile(path.join(directory, "a.png"), "utf8")).toBe("img");
  });

  it("says that the usage left does not cover the price", async () => {
    answers["POST /images"] = () => refusal("usage_limit_reached", 429);
    await expect(
      execute("generate_image", { prompt: "A fish" }),
    ).rejects.toThrow("do not cover the whole price");
  });

  it("sends no request that is too large for Octavo", async () => {
    await services.refresh();
    options.resolveImageReference = () =>
      Promise.resolve({
        type: "image",
        mimeType: "image/png",
        data: "a".repeat(20_000_000),
      });
    requests.length = 0;
    await expect(
      execute("generate_image", {
        prompt: "A fish",
        input_references: ["large.png"],
      }),
    ).rejects.toThrow("20 MB");
    expect(requests).toEqual([]);
  });

  it("submits, follows and saves a video, and remembers whose it is", async () => {
    await execute("generate_video", { prompt: "A fish", output_path: "a.mp4" });
    expect(await readFile(path.join(directory, "a.mp4"), "utf8")).toBe("mp4");
    expect(
      requests
        .filter(({ route }) => route.includes("/videos"))
        .map(({ route, authorization }) => [route, authorization]),
    ).toEqual([
      ["POST /videos", "Bearer token"],
      ["GET /videos/job-1", "Bearer token"],
      ["GET /videos/job-1/content?index=0", "Bearer token"],
    ]);
    expect(
      JSON.parse(
        await readFile(path.join(directory, "jobs/job-1.json"), "utf8"),
      ),
    ).toMatchObject({ providerId: "octavo-account" });
  });

  it("does not warn of a charge for a video that Octavo refused", async () => {
    answers["POST /videos"] = () => refusal("usage_limit_reached", 429);
    const failure = await execute("generate_video", { prompt: "A fish" }).then(
      () => "",
      (error: Error) => error.message,
    );
    expect(failure).toContain("nothing was generated or charged");
    expect(failure).not.toContain("may already be billed");
    expect(await readdir(path.join(directory, "jobs"))).toEqual([]);
  });

  it("lists Octavo's video models even when OpenRouter's cannot be read", async () => {
    const { details } = await execute("list_video_models", {});
    expect(details).toMatchObject({
      selectedModelId: "video-1",
      selectedProviderId: "octavo-account",
      models: [{ id: "video-1" }],
    });
  });

  it("asks to sign in again once the account is gone", async () => {
    options.octavo = () => undefined;
    for (const tool of ["generate_image", "generate_video"])
      await expect(execute(tool, { prompt: "A fish" })).rejects.toThrow(
        "Sign in again",
      );
    expect(requests).toEqual([]);
  });
});

it("finds what took the place of a model that Octavo dropped", async () => {
  const route = "GET /models?output_modalities=decisions&test=true";
  const list = (...ids: string[]) => {
    answers[route] = () =>
      Response.json({ data: ids.map((id) => entry(id, "decisions")) });
  };
  const reads = () =>
    requests.filter((request) => request.route === route).length;
  list("old", "other");
  await services.refresh();

  // Read moments ago, yet it still names the model: it is read again.
  list("new", "other");
  expect(await services.replacementFor("decisions", "old")).toBe("new");
  expect(reads()).toBe(2);
  // Now the list knows, so asking once more reads nothing.
  expect(await services.replacementFor("decisions", "old")).toBe("new");
  expect(reads()).toBe(2);
  // Still the first one after another look: nothing takes its place.
  expect(await services.replacementFor("decisions", "new")).toBeUndefined();
});

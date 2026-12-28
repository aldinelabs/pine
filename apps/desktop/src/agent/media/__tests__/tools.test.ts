import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ToolGate } from "../../gate";
import {
  ACTIVATE_MEDIA_GENERATION_TOOL_NAME,
  GENERATE_IMAGE_TOOL_NAME,
  MEDIA_GENERATION_DYNAMIC_TOOL_NAMES,
  createMediaGenerationToolDefinitions,
  mergeImageParameters,
  type MediaGenerationToolOptions,
} from "../tools";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

async function createOutputDirectory(): Promise<string> {
  const root = await mkdtemp(
    path.join(
      process.platform === "darwin" ? "/private/tmp" : os.tmpdir(),
      "pine-media-",
    ),
  );
  temporaryDirectories.push(root);
  return root;
}

function fakeGate(
  review: ToolGate["reviewPrivilegedCall"] = vi.fn(() =>
    Promise.resolve({ kind: "allow" as const }),
  ),
) {
  return {
    isApprovedCommand: vi.fn(() => false),
    resetTurn: vi.fn(),
    reviewBashCommand: vi.fn(),
    reviewDenial: vi.fn(),
    reviewFileCall: vi.fn(),
    reviewPrivilegedCall: review,
  } satisfies ToolGate;
}

function pngOutput(data = Buffer.from("image-bytes").toString("base64")) {
  return {
    api: "openrouter-images" as const,
    model: "google/gemini-3-pro-image",
    output: [
      { type: "image" as const, data, mimeType: "image/png" },
      { type: "text" as const, text: "A red circle on white." },
    ],
    provider: "openrouter",
    stopReason: "stop" as const,
    timestamp: Date.now(),
  };
}

function createOptions(
  overrides: Partial<MediaGenerationToolOptions> = {},
): MediaGenerationToolOptions {
  return {
    activateMediaGeneration: vi.fn(),
    authorizeWrite: (targetPath) => Promise.resolve(targetPath),
    cwd: "/tmp/pine-project",
    getApprovalMode: () => "auto-approve",
    getGate: () => fakeGate(),
    outputDirectory: "/tmp/pine-project-tmp/media",
    resolveApiKey: () => Promise.resolve("sk-or-test"),
    ...overrides,
  };
}

function toolNamed(
  options: MediaGenerationToolOptions,
  name: string,
): ToolDefinition {
  const tool = createMediaGenerationToolDefinitions(options).find(
    (candidate) => candidate.name === name,
  );
  if (!tool) throw new Error(`Missing tool: ${name}`);
  return tool;
}

async function execute(
  options: MediaGenerationToolOptions,
  name: string,
  params: unknown = {},
) {
  return toolNamed(options, name).execute(
    "call-1",
    params,
    undefined,
    undefined,
    {} as never,
  );
}

describe("createMediaGenerationToolDefinitions", () => {
  it("registers nothing until the runtime can activate media generation", () => {
    expect(
      createMediaGenerationToolDefinitions(
        createOptions({ activateMediaGeneration: undefined }),
      ),
    ).toEqual([]);
  });

  it("registers the activator before the hidden image tool", () => {
    const names = createMediaGenerationToolDefinitions(createOptions()).map(
      (tool) => tool.name,
    );

    expect(names).toEqual([
      ACTIVATE_MEDIA_GENERATION_TOOL_NAME,
      ...MEDIA_GENERATION_DYNAMIC_TOOL_NAMES,
    ]);
  });

  it("has the agent ask before it makes alternatives of a picture", () => {
    const tool = createMediaGenerationToolDefinitions(createOptions()).find(
      ({ name }) => name === GENERATE_IMAGE_TOOL_NAME,
    );
    expect(tool?.description).toContain("one image for each picture");
    expect(tool?.description).toContain("first ask the user");
    expect(tool?.description).toContain("ask_user_question");
  });

  it("activates image generation and returns prompt guidance", async () => {
    const activateMediaGeneration = vi.fn();
    const options = createOptions({ activateMediaGeneration });

    const result = await execute(options, ACTIVATE_MEDIA_GENERATION_TOOL_NAME);

    expect(activateMediaGeneration).toHaveBeenCalledOnce();
    expect(result.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("Media generation is active"),
    });
    expect(result.details).toMatchObject({
      activatedToolNames: [...MEDIA_GENERATION_DYNAMIC_TOOL_NAMES],
    });
  });
});

describe("generate_image", () => {
  it("asks for configuration when OpenRouter has no credential", async () => {
    const options = createOptions({
      resolveApiKey: () => Promise.resolve(undefined),
    });

    await expect(
      execute(options, GENERATE_IMAGE_TOOL_NAME, { prompt: "A red circle" }),
    ).rejects.toThrow(/OpenRouter is not configured/u);
  });

  it("never exposes a model argument", () => {
    const parameters = toolNamed(createOptions(), GENERATE_IMAGE_TOOL_NAME)
      .parameters as { properties: Record<string, unknown> };

    expect(Object.keys(parameters.properties)).toEqual([
      "input_references",
      "prompt",
      "parameters",
      "output_path",
    ]);
  });

  it("resolves local and OpenRouter-shaped references before generation", async () => {
    const generateImages = vi.fn(() => Promise.resolve(pngOutput()));
    const resolveImageReference = vi.fn((reference: string) =>
      Promise.resolve({
        type: "image" as const,
        data: reference === "/tmp/reference.png" ? "AAA" : "BBB",
        mimeType: "image/png",
      }),
    );
    const options = createOptions({
      generateImages,
      resolveImageReference,
    });

    await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      input_references: [
        "/tmp/reference.png",
        {
          type: "image_url",
          image_url: { url: "https://example.com/ref.jpg" },
        },
      ],
      prompt: "Make a variation",
    });

    expect(resolveImageReference).toHaveBeenNthCalledWith(
      1,
      "/tmp/reference.png",
      undefined,
    );
    expect(resolveImageReference).toHaveBeenNthCalledWith(
      2,
      "https://example.com/ref.jpg",
      undefined,
    );
    expect(generateImages).toHaveBeenCalledWith(
      expect.objectContaining({
        input: [
          { type: "text", text: "Make a variation" },
          { type: "image", data: "AAA", mimeType: "image/png" },
          { type: "image", data: "BBB", mimeType: "image/png" },
        ],
      }),
    );
  });

  it("uses the image model picked in the model selector", async () => {
    const generateImages = vi.fn(() => Promise.resolve(pngOutput()));
    const options = createOptions({
      imageModelSelection: () => ({
        modelId: "google/gemini-2.5-flash-image",
        providerId: "openrouter",
      }),
      generateImages,
    });

    await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      model: "acme/not-an-image-model",
      prompt: "A red circle",
    });

    expect(generateImages).toHaveBeenCalledWith(
      expect.objectContaining({
        model: expect.objectContaining({
          id: "google/gemini-2.5-flash-image",
        }),
      }),
    );
  });

  it("keeps what the image used beside the result, unseen by the model", async () => {
    const usage = {
      input: 5,
      output: 1_290,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 1_295,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0.039 },
    };
    const options = createOptions({
      generateImages: () => Promise.resolve({ ...pngOutput(), usage }),
    });

    const result = await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      prompt: "A red circle",
    });

    expect(result.details).toMatchObject({ providerId: "openrouter", usage });
    expect(JSON.stringify(result.content)).not.toContain("1290");
  });

  it("falls back to the default when the user never picked a model", async () => {
    const generateImages = vi.fn(() => Promise.resolve(pngOutput()));
    const options = createOptions({ generateImages });

    await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      prompt: "A red circle",
    });

    expect(generateImages).toHaveBeenCalledWith(
      expect.objectContaining({
        model: expect.objectContaining({ id: "google/gemini-3-pro-image" }),
      }),
    );
  });

  it("reports a stale model selection instead of picking another model", async () => {
    const options = createOptions({
      imageModelSelection: () => ({
        modelId: "acme/not-an-image-model",
        providerId: "openrouter",
      }),
    });

    await expect(
      execute(options, GENERATE_IMAGE_TOOL_NAME, { prompt: "A red circle" }),
    ).rejects.toThrow(/pick another image model in Pine's settings/u);
  });

  it("runs the ChatGPT subscription source with the ChatGPT sign-in", async () => {
    const outputDirectory = await createOutputDirectory();
    const review = vi.fn(() => Promise.resolve({ kind: "allow" as const }));
    const generateImages = vi.fn(() =>
      Promise.resolve({
        ...pngOutput(),
        api: "openai-codex-images",
        model: "gpt-image-9-codex",
        output: pngOutput().output.slice(0, 1),
        provider: "openai-codex-images",
      }),
    );
    const resolveApiKey = vi.fn(() => Promise.resolve("sk-or-test"));
    const options = createOptions({
      generateImages,
      getGate: () => fakeGate(review),
      imageModelSelection: () => ({
        modelId: "chatgpt-image",
        providerId: "openai-codex-images",
      }),
      outputDirectory,
      resolveApiKey,
      resolveChatGptAccessToken: () => Promise.resolve("chatgpt-token"),
    });

    const result = await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      prompt: "A pine tree",
    });

    expect(resolveApiKey).not.toHaveBeenCalled();
    expect(generateImages).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: "chatgpt-token",
        model: expect.objectContaining({ id: "chatgpt-image" }),
      }),
    );
    expect(review).toHaveBeenCalledWith(
      expect.objectContaining({
        description:
          "Generate an image with GPT Image on the ChatGPT subscription",
        evidence: expect.stringContaining("Codex usage"),
      }),
    );
    expect(result.content[0]).toMatchObject({
      text: expect.stringContaining(
        "with GPT Image (gpt-image-9-codex, ChatGPT subscription)",
      ),
    });
    expect(result.details).toMatchObject({
      generatedBy: "gpt-image-9-codex",
      subscription: "chatgpt",
    });
    const [file] = (result.details as { files: { path: string }[] }).files;
    expect(await readFile(file?.path ?? "", "utf8")).toBe("image-bytes");
  });

  it("asks for a ChatGPT sign-in when the subscription source has none", async () => {
    const options = createOptions({
      imageModelSelection: () => ({
        modelId: "chatgpt-image",
        providerId: "openai-codex-images",
      }),
      resolveChatGptAccessToken: () => Promise.resolve(undefined),
    });

    await expect(
      execute(options, GENERATE_IMAGE_TOOL_NAME, { prompt: "A pine tree" }),
    ).rejects.toThrow(/not signed in to OpenAI Codex/u);
  });

  it("requires approval before reaching the provider", async () => {
    const review = vi.fn(() =>
      Promise.resolve({ kind: "deny" as const, reason: "no images today" }),
    );
    const generateImages = vi.fn(() => Promise.resolve(pngOutput()));
    const options = createOptions({
      generateImages,
      getGate: () => fakeGate(review),
    });

    await expect(
      execute(options, GENERATE_IMAGE_TOOL_NAME, { prompt: "A red circle" }),
    ).rejects.toThrow("no images today");
    expect(review).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining("Google: Nano Banana Pro"),
        toolName: GENERATE_IMAGE_TOOL_NAME,
      }),
    );
    expect(generateImages).not.toHaveBeenCalled();
  });

  it("skips review in YOLO mode", async () => {
    const review = vi.fn(() => Promise.resolve({ kind: "deny" as const }));
    const outputDirectory = await createOutputDirectory();
    const options = createOptions({
      generateImages: () => Promise.resolve(pngOutput()),
      getApprovalMode: () => "YOLO",
      getGate: () => fakeGate(review),
      outputDirectory,
    });

    await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      prompt: "A red circle",
    });

    expect(review).not.toHaveBeenCalled();
  });

  it("saves generated images without opening them and reports the paths", async () => {
    const outputDirectory = await createOutputDirectory();
    const options = createOptions({
      generateImages: () => Promise.resolve(pngOutput()),
      outputDirectory,
    });

    const result = await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      prompt: "A red circle on a plain white background",
    });

    const files = (
      result.details as { files: { mimeType: string; path: string }[] }
    ).files;
    expect(files).toHaveLength(1);
    expect(files[0]?.mimeType).toBe("image/png");
    expect(files[0]?.path.startsWith(outputDirectory)).toBe(true);
    const file = files[0];
    if (!file) throw new Error("expected one generated image file");
    expect(await readFile(file.path, "utf8")).toBe("image-bytes");
    expect(result.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("A red circle on white."),
    });
    expect(result.content[0]).toMatchObject({
      text: expect.stringContaining("Pine does not open generated images"),
    });
  });

  it("writes to a requested project path and numbers extra images", async () => {
    const authorizeWrite = vi.fn((targetPath: string) =>
      Promise.resolve(targetPath),
    );
    const output = pngOutput();
    output.output.push({
      type: "image",
      data: Buffer.from("second-image").toString("base64"),
      mimeType: "image/webp",
    });
    const options = createOptions({
      authorizeWrite,
      cwd: "/tmp/pine-project",
      generateImages: () => Promise.resolve(output),
    });

    const result = await execute(options, GENERATE_IMAGE_TOOL_NAME, {
      output_path: "assets/hero",
      prompt: "A red circle",
    });

    expect(authorizeWrite.mock.calls.map(([target]) => target)).toEqual([
      path.join("/tmp/pine-project", "assets/hero.png"),
      path.join("/tmp/pine-project", "assets/hero-2.webp"),
    ]);
    expect(
      (result.details as { files: { path: string }[] }).files.map(
        (file) => file.path,
      ),
    ).toEqual([
      path.join("/tmp/pine-project", "assets/hero.png"),
      path.join("/tmp/pine-project", "assets/hero-2.webp"),
    ]);
  });

  it("surfaces provider failures", async () => {
    const options = createOptions({
      generateImages: () =>
        Promise.resolve({
          ...pngOutput(),
          errorMessage: "Upstream model is unavailable",
          output: [],
          stopReason: "error" as const,
        }),
    });

    await expect(
      execute(options, GENERATE_IMAGE_TOOL_NAME, { prompt: "A red circle" }),
    ).rejects.toThrow("Upstream model is unavailable");
  });
});

describe("mergeImageParameters", () => {
  const payload = {
    messages: [{ role: "user" }],
    modalities: ["image"],
    model: "google/gemini-3-pro-image",
    stream: false,
  };

  it("adds model-specific options to the request body", () => {
    expect(
      mergeImageParameters(payload, {
        aspect_ratio: "16:9",
        image_config: { aspect_ratio: "16:9" },
      }),
    ).toEqual({
      ...payload,
      aspect_ratio: "16:9",
      image_config: { aspect_ratio: "16:9" },
    });
  });

  it("keeps the prompt frame under Pine's control", () => {
    expect(
      mergeImageParameters(payload, {
        messages: [],
        model: "acme/other",
        stream: true,
      }),
    ).toEqual(payload);
  });

  it("leaves the payload untouched without parameters", () => {
    expect(mergeImageParameters(payload, undefined)).toBe(payload);
  });
});

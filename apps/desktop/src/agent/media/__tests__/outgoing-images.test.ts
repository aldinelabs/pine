// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Api, Context, Message, Model } from "@earendil-works/pi-ai";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShrinkRequest, ShrunkImage } from "../image-codec-worker.mts";
import {
  OutgoingImages,
  sentImageFormat,
  shrinkOutgoingImages,
} from "../outgoing-images";
import { flat, testPng } from "./testPng";

const png = testPng(320, 200, flat);
const image = (data: string, mimeType = "image/png") => ({
  type: "image" as const,
  data,
  mimeType,
});
const user = (...content: Extract<Message, { role: "user" }>["content"][]) =>
  ({ role: "user", content: content.flat(), timestamp: 1 }) as Message;
const toolResult = (toolName: string, data: string): Message => ({
  role: "toolResult",
  toolCallId: `call_${toolName}`,
  toolName,
  content: [{ type: "text", text: "Done." }, image(data)],
  isError: false,
  timestamp: 1,
});

function fakeCodec(
  result: (request: ShrinkRequest) => ShrunkImage | undefined = ({
    data,
    format,
  }) => ({ data: `small-${data.length}`, mimeType: `image/${format}` }),
) {
  return {
    shrink: vi.fn((request: ShrinkRequest) => Promise.resolve(result(request))),
  };
}

describe("OutgoingImages", () => {
  it("shrinks every source's images and keeps the originals", async () => {
    const images = new OutgoingImages(fakeCodec());
    const context: Context = {
      systemPrompt: "Be brief.",
      messages: [
        user([{ type: "text", text: "Look" }, image(png)]),
        toolResult("read", png),
        toolResult("screenshot", png),
        toolResult("mcp__figma__export", png),
        { role: "user", content: "And now?", timestamp: 2 },
      ],
    };
    const before = structuredClone(context);
    const sent = await images.shrink(context, "webp");
    expect(context).toEqual(before);
    expect(JSON.stringify(sent)).not.toContain(png);
    expect(JSON.stringify(sent).match(/small-/g)).toHaveLength(4);
    expect(sent.systemPrompt).toBe("Be brief.");
    expect(sent.messages[4]).toBe(context.messages[4]);
    expect(sent.messages[2]).toMatchObject({
      content: [
        { type: "text", text: "Done." },
        image(`small-${png.length}`, "image/webp"),
      ],
    });
  });

  it("leaves other formats alone, whatever their stated type", async () => {
    const codec = fakeCodec();
    const base64 = (text: string) => Buffer.from(text).toString("base64");
    const message = user([
      image("/9j/4AAQSkZJRg==", "image/png"),
      image(base64("GIF89a......"), "image/gif"),
      image(base64("RIFF....WEBPVP8 "), "image/webp"),
    ]);
    const sent = await new OutgoingImages(codec).shrink(
      { messages: [message] },
      "webp",
    );
    expect(sent.messages[0]).toBe(message);
    expect(codec.shrink).not.toHaveBeenCalled();
  });

  it("sends the original when there is no smaller copy, and remembers", async () => {
    const codec = fakeCodec(() => undefined);
    const images = new OutgoingImages(codec);
    const context = { messages: [user([image(png)])] };
    expect(await images.shrink(context, "webp")).toEqual(context);
    expect(await images.shrink(context, "webp")).toEqual(context);
    expect(codec.shrink).toHaveBeenCalledTimes(1);
  });

  it("shrinks an image once per format, also in parallel requests", async () => {
    const codec = fakeCodec();
    const images = new OutgoingImages(codec);
    const context = { messages: [toolResult("read", png)] };
    const [first, second] = await Promise.all([
      images.shrink(context, "webp"),
      images.shrink(structuredClone(context), "webp"),
    ]);
    expect(second).toEqual(first);
    expect(await images.shrink(context, "webp")).toEqual(first);
    expect(codec.shrink).toHaveBeenCalledTimes(1);
    await images.shrink(context, "jpeg");
    expect(codec.shrink).toHaveBeenCalledTimes(2);
  });

  it("forgets the copies sent longest ago", async () => {
    const codec = fakeCodec(() => ({
      data: "x".repeat(40),
      mimeType: "image/webp",
    }));
    const images = new OutgoingImages(codec, 100);
    const send = (width: number) =>
      images.shrink(
        { messages: [user([image(testPng(width, 1, flat))])] },
        "webp",
      );
    await send(1);
    await send(2);
    await send(1);
    await send(3);
    expect(codec.shrink).toHaveBeenCalledTimes(3);
    await send(1);
    expect(codec.shrink).toHaveBeenCalledTimes(3);
    await send(2);
    expect(codec.shrink).toHaveBeenCalledTimes(4);
  });
});

describe("sentImageFormat", () => {
  it.each([
    ["anthropic", "claude-opus-5-6", "webp"],
    ["deepseek", "deepseek-flash", "webp"],
    ["xai", "grok-4.3", "webp"],
    ["amazon-bedrock", "us.anthropic.claude-opus-5-6-v1:0", "webp"],
    ["openrouter", "openai/gpt-6.3-astra", "webp"],
    ["my-relay", "gemini-3-pro", "webp"],
    ["octavo-account", "deepseek-v4.1-flash", "webp"],
    // Z.ai documents only JPEG and PNG.
    ["zai", "glm-4.6v", "jpeg"],
    // Open models, on whichever server the user or a router picks.
    ["openrouter", "deepseek/deepseek-v4.1-flash", "jpeg"],
    ["openrouter", "openai/gpt-oss-120b", "jpeg"],
    ["llama.cpp", "qwen3-vl-8b", "jpeg"],
    ["octavo-account", "glm-4.6v", "jpeg"],
  ])("%s %s goes as %s", (provider, id, format) => {
    expect(sentImageFormat({ provider, id })).toBe(format);
  });
});

describe("shrinkOutgoingImages", () => {
  const cleanups: (() => Promise<unknown>)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup();
  });

  /** A runtime with one provider, and the bodies its server receives. */
  async function setUp(id: string, images?: OutgoingImages) {
    const bodies: string[] = [];
    const server = http.createServer((request, response) => {
      let body = "";
      request.on("data", (part) => (body += String(part)));
      request.on("end", () => {
        bodies.push(body);
        response.writeHead(400, { "content-type": "application/json" });
        response.end('{"error":{"message":"no"}}');
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const directory = await mkdtemp(path.join(tmpdir(), "pine-images-"));
    cleanups.push(async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await rm(directory, { force: true, recursive: true });
    });
    const { port } = server.address() as AddressInfo;
    const modelsPath = path.join(directory, "models.json");
    await writeFile(
      modelsPath,
      JSON.stringify({
        providers: {
          relay: {
            api: "openai-completions",
            apiKey: "test",
            baseUrl: `http://127.0.0.1:${port}/v1`,
            models: [{ id, input: ["text", "image"] }],
          },
        },
      }),
    );
    const runtime = shrinkOutgoingImages(
      await ModelRuntime.create({
        authPath: path.join(directory, "auth.json"),
        modelsPath,
        modelsStorePath: path.join(directory, "models-store.json"),
      }),
      images,
    );
    const model = runtime.getModel("relay", id) as Model<Api>;
    return { runtime, model, bodies };
  }

  const context: Context = {
    systemPrompt: "Be brief.",
    messages: [user([{ type: "text", text: "Look" }, image(png)])],
  };

  it("puts the same small copy in every request", async () => {
    const { runtime, model, bodies } = await setUp("claude-test");
    const options = { maxRetries: 0 };
    await runtime.completeSimple(model, context, options);
    await runtime.completeSimple(model, structuredClone(context), options);
    await runtime.complete(model, context, options);
    expect(bodies).toHaveLength(3);
    for (const body of bodies) {
      expect(body).toContain("data:image/webp;base64,");
      expect(body).not.toContain(png);
      expect(body).toContain("Be brief.");
    }
    expect(bodies[1]).toBe(bodies[0]);
  });

  it("sends the original when shrinking fails", async () => {
    const images = new OutgoingImages(fakeCodec(() => undefined));
    const { runtime, model, bodies } = await setUp("claude-test", images);
    await runtime.completeSimple(model, context, { maxRetries: 0 });
    expect(bodies[0]).toContain(`data:image/png;base64,${png}`);
  });

  it("stops waiting when the user stops the reply", async () => {
    const images = new OutgoingImages({
      shrink: () => new Promise(() => undefined),
    });
    const { runtime, model, bodies } = await setUp("claude-test", images);
    const controller = new AbortController();
    const reply = runtime.completeSimple(model, context, {
      signal: controller.signal,
    });
    controller.abort();
    expect((await reply).stopReason).toBe("aborted");
    expect(bodies).toHaveLength(0);
  });
});

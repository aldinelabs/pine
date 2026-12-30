// @vitest-environment node
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { PineAgentRuntime } from "../runtime";

/** Room for one of the recordings below, not for two. */
vi.mock("../backports/catalog", async (original) => ({
  ...(await original<object>()),
  nativeMediaSupport: () => ({
    audio: true,
    video: true,
    audioLimit: { seconds: 1_200, decodedBytes: 3_000_000 },
  }),
}));

interface ProviderRequest {
  model: string;
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}
type Reply =
  { tool: string; arguments: object } | { text: string } | "fail" | "too long";

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** A minute of silence at 16 kHz; `salt` tells two of them apart. */
function wav(salt: number): Buffer {
  const size = 60 * 16_000 * 2;
  const bytes = Buffer.alloc(44 + size);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(36 + size, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(16_000, 24);
  bytes.writeUInt32LE(32_000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(size, 40);
  bytes[44] = salt;
  return bytes;
}

async function setUp(answer: (request: ProviderRequest) => Reply) {
  const requests: ProviderRequest[] = [];
  const server = http.createServer((request, response) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => (body += chunk));
    request.on("end", () => {
      const payload = JSON.parse(body) as ProviderRequest;
      requests.push(payload);
      const reply = answer(payload);
      if (reply === "fail" || reply === "too long") {
        const message =
          reply === "fail" ? "No room." : "context_length_exceeded: recordings";
        response.writeHead(400, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: { message } }));
        return;
      }
      response.writeHead(200, { "content-type": "text/event-stream" });
      const isCall = "tool" in reply;
      for (const choice of [
        {
          delta: isCall
            ? {
                role: "assistant",
                tool_calls: [
                  {
                    index: 0,
                    id: `call-${requests.length}`,
                    type: "function",
                    function: {
                      name: reply.tool,
                      arguments: JSON.stringify(reply.arguments),
                    },
                  },
                ],
              }
            : { role: "assistant", content: reply.text },
          finish_reason: null,
        },
        { delta: {}, finish_reason: isCall ? "tool_calls" : "stop" },
      ])
        response.write(
          `data: ${JSON.stringify({
            id: "mock",
            object: "chat.completion.chunk",
            created: 0,
            model: "mock",
            choices: [{ index: 0, ...choice }],
          })}\n\n`,
        );
      response.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(
    () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        // The last answer may still be on its way.
        server.closeAllConnections();
      }),
  );
  const root = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "pine-audio-room-")),
  );
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "own"),
    folders: [{ access: "read-write" as const, path: path.join(root, "own") }],
    sessionsRoot: path.join(root, "data", "sessions"),
    projectName: "Own",
  };
  await mkdir(location.agentDir, { recursive: true });
  await mkdir(location.cwd, { recursive: true });
  await writeFile(path.join(location.cwd, "one.wav"), wav(1));
  await writeFile(path.join(location.cwd, "two.wav"), wav(2));
  const model = (id: string) => ({
    id,
    name: id,
    contextWindow: 200_000,
    maxTokens: 8_192,
    input: ["text"],
  });
  await writeFile(
    path.join(location.agentDir, "models.json"),
    JSON.stringify({
      providers: {
        verify: {
          api: "openai-completions",
          apiKey: "verify-key",
          baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
          models: [model("main"), model("writer")],
        },
      },
    }),
  );
  await writeFile(
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: "verify",
      defaultModel: "main",
    }),
  );
  await writeFile(
    path.join(location.agentDir, "pine-settings.json"),
    JSON.stringify({
      promptRewriteModel: { providerId: "verify", modelId: "writer" },
    }),
  );
  const runtime: PineAgentRuntime = new PineAgentRuntime({
    emit: (event) => {
      if (event.type === "host-request")
        runtime.resolveHostRequest(event.requestId, {
          ok: false,
          error: "Not known.",
        });
    },
  });
  cleanups.push(async () => {
    await runtime.dispose();
  });
  const { session } = await runtime.createSession(location);
  const live = (
    runtime as unknown as {
      liveSessions: Map<
        string,
        {
          session: {
            prompt(text: string): Promise<void>;
            compact(): Promise<{ summary: string }>;
            waitForIdle(): Promise<void>;
            sessionManager: {
              getBranch(): { type: string; summary?: string }[];
            };
          };
        }
      >;
    }
  ).liveSessions.get(session.id)!;
  return { requests, live };
}

it("compacts before a recording that does not fit, then attaches it", async () => {
  const attach = (file: string) => ({
    tool: "read_media",
    arguments: { path: file },
  });
  const turns: Reply[] = [
    attach("one.wav"),
    { text: "Heard." },
    attach("two.wav"),
    {
      tool: "submit_session_summary",
      arguments: { summary: "## Goal\nThe first recording says hello." },
    },
    attach("two.wav"),
    { text: "Heard both." },
  ];
  const sent: string[] = [];
  const { live } = await setUp((request) => {
    // Titles are written on the side.
    if (!request.tools?.some((tool) => tool.function.name === "read_media"))
      return { text: "Title" };
    sent.push(JSON.stringify(request.messages));
    return turns.shift() ?? { text: "Too many." };
  });
  await live.session.prompt("Hear one");
  await live.session.prompt("Hear two");
  await vi.waitFor(() => expect(sent).toHaveLength(6), { timeout: 15_000 });
  await live.session.waitForIdle();

  const ONE = "Media attached by read_media (one.wav)";
  const TWO = "Media attached by read_media (two.wav)";
  // The model still hears the first recording when it writes the summary.
  expect(sent[3]).toContain(ONE);
  expect(sent[3]).toContain("What each recording attached so far");
  expect(sent[3]).not.toContain(TWO);
  expect(sent[5]).toContain("The first recording says hello.");
  expect(sent[5]).toContain(TWO);
  expect(sent[5]).not.toContain(ONE);
}, 30_000);

it("has the prompt optimization model write the summary when the chat's cannot", async () => {
  let isDown = false;
  const { live, requests } = await setUp((request) => {
    if (request.model === "writer") return { text: "## Goal\nCarry on." };
    return isDown ? "fail" : { text: "Hi." };
  });
  await live.session.prompt("hello");
  await live.session.prompt("a long story ".repeat(8_000));
  isDown = true;
  const { summary } = await live.session.compact();
  expect(summary).toContain("Carry on.");
  expect(requests.some(({ model }) => model === "writer")).toBe(true);
}, 30_000);

it("goes on without the recordings when the provider refuses them all the same", async () => {
  const turns: Reply[] = [
    { tool: "read_media", arguments: { path: "one.wav" } },
    { text: "Heard." },
    "too long",
  ];
  const sent: string[] = [];
  const { live } = await setUp((request) => {
    // Titles, and the summary.
    if (!request.tools?.some((tool) => tool.function.name === "read_media"))
      return { text: "## Goal\nCarry on." };
    const messages = JSON.stringify(request.messages);
    sent.push(messages);
    const turn = turns.shift();
    if (turn) return turn;
    return messages.includes("Media attached by read_media")
      ? "too long"
      : { text: "Going on." };
  });
  await live.session.prompt("Hear one");
  await live.session.prompt("And now?");
  await live.session.waitForIdle();

  expect(sent.at(-1)).toContain("Carry on.");
  expect(sent.at(-1)).toContain("And now?");
  expect(sent.at(-1)).not.toContain("Media attached by read_media");
}, 30_000);

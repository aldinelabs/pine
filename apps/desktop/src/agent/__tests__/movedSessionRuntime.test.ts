// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  findSessionFiles,
  packSession,
  unpackSession,
  type PackagePlace,
} from "../../main/sessionMove/sessionPackage";
import { PineAgentRuntime } from "../runtime";

/** A chat completions request body as the provider receives it. */
interface ProviderRequest {
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}

const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** An OpenAI-compatible provider that records requests and answers "OK.". */
async function mockProvider(): Promise<{
  port: number;
  requests: ProviderRequest[];
}> {
  const requests: ProviderRequest[] = [];
  const server = http.createServer((request, response) => {
    // Decode the stream as a whole: a character split between two chunks
    // would otherwise turn into replacement characters.
    request.setEncoding("utf8");
    let body = "";
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    request.on("end", () => {
      const payload = JSON.parse(body) as ProviderRequest;
      // Conversation turns only; a title request has just its own tool.
      if (payload.tools?.some((tool) => tool.function.name === "read"))
        requests.push(payload);
      response.writeHead(200, { "content-type": "text/event-stream" });
      for (const delta of [
        { delta: { role: "assistant", content: "OK." }, finish_reason: null },
        { delta: {}, finish_reason: "stop" },
      ])
        response.write(
          `data: ${JSON.stringify({
            id: "mock",
            object: "chat.completion.chunk",
            created: 0,
            model: "mock",
            choices: [{ index: 0, ...delta }],
          })}\n\n`,
        );
      response.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(
    () => new Promise<void>((resolve) => server.close(() => resolve())),
  );
  return { port: (server.address() as AddressInfo).port, requests };
}

/** One device: its own folders, data and models. */
async function device(name: string, port: number, model = "small") {
  const root = await mkdtemp(path.join(os.tmpdir(), `pine-moved-${name}-`));
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const agentDir = path.join(root, "agent");
  const cwd = path.join(root, "source");
  const projectRoot = path.join(root, "project");
  const sessionsRoot = path.join(projectRoot, "sessions");
  for (const directory of [agentDir, cwd, sessionsRoot])
    await mkdir(directory, { recursive: true });
  await writeFile(path.join(cwd, "AGENTS.md"), "Always answer briefly.");
  await writeFile(
    path.join(agentDir, "models.json"),
    JSON.stringify({
      providers: {
        verify: {
          api: "openai-completions",
          apiKey: "verify-key",
          baseUrl: `http://127.0.0.1:${port}/v1`,
          models: [
            {
              id: model,
              name: "Test model",
              contextWindow: 200_000,
              maxTokens: 8_192,
              input: ["text"],
            },
          ],
        },
      },
    }),
  );
  await writeFile(
    path.join(agentDir, "settings.json"),
    JSON.stringify({ defaultProvider: "verify", defaultModel: model }),
  );
  const place: PackagePlace = {
    device: { name, platform: "darwin" },
    dataPaths: {
      projectRoot,
      sessionsRoot,
      attachmentsRoot: path.join(projectRoot, "attachments"),
      cacheRoot: path.join(projectRoot, "cache"),
    },
    cwd,
    folders: [{ id: "shared", path: cwd }],
  };
  return {
    root,
    place,
    location: {
      agentDir,
      cwd,
      folders: [{ access: "read-write" as const, path: cwd }],
      sessionsRoot,
      projectName: "Thesis",
    },
  };
}

/** A runtime whose host answers that nothing is known. */
function testRuntime() {
  const runtime: PineAgentRuntime = new PineAgentRuntime({
    emit: (event) => {
      if (event.type !== "host-request") return;
      runtime.resolveHostRequest(
        event.requestId,
        event.request.kind === "live-context"
          ? {
              ok: true,
              response: {
                kind: "live-context",
                result: { op: "increment", increment: null },
              },
            }
          : {
              ok: true,
              response: { kind: "approximate-location", location: null },
            },
      );
    },
  });
  cleanups.push(async () => {
    await runtime.dispose();
  });
  return runtime;
}

async function answered(
  runtime: PineAgentRuntime,
  sessionId: string,
  message: string,
): Promise<void> {
  await runtime.prompt(sessionId, message);
  const { session } = (
    runtime as unknown as {
      liveSessions: Map<string, { session: { waitForIdle(): Promise<void> } }>;
    }
  ).liveSessions.get(sessionId)!;
  await session.waitForIdle();
}

/** A conversation of one answer that moved from one device to another. */
async function movedConversation(model?: string) {
  const provider = await mockProvider();
  const from = await device("Laptop", provider.port);
  const to = await device("Studio", provider.port, model);
  const first = testRuntime();
  const { session } = await first.createSession(from.location);
  await answered(first, session.id, "hi");
  await first.dispose();

  const directory = path.join(from.root, "package");
  await mkdir(directory);
  await packSession(from.place, [session.id], directory);
  await unpackSession(to.place, directory, 1_800_000_000_000);
  const files = await findSessionFiles(
    to.location.sessionsRoot,
    new Set([session.id]),
  );
  const second = testRuntime();
  const opened = await second.openSession(to.location, files.get(session.id)!);
  return { provider, from, to, id: session.id, runtime: second, opened };
}

it("continues with the same request prefix and one new notice", async () => {
  const { provider, from, to, id, runtime } = await movedConversation();
  await answered(runtime, id, "go on");

  const [before, after] = provider.requests as [
    ProviderRequest,
    ProviderRequest,
  ];
  expect(JSON.stringify(after.tools)).toBe(JSON.stringify(before.tools));
  expect(after.messages.slice(0, before.messages.length)).toEqual(
    before.messages,
  );
  const added = JSON.stringify(after.messages.slice(before.messages.length));
  expect(added).toContain("moved this conversation from the computer");
  expect(added).toContain(JSON.stringify(from.place.cwd).slice(1, -1));
  expect(added).toContain(JSON.stringify(to.place.cwd).slice(1, -1));

  // Said once; the next message only adds itself.
  await answered(runtime, id, "and on");
  const third = provider.requests[2];
  expect(third.messages.slice(0, after.messages.length)).toEqual(
    after.messages,
  );
  expect(
    JSON.stringify(third.messages.slice(after.messages.length)),
  ).not.toContain("moved this conversation");
}, 30_000);

it("waits for a choice when the model is not on this device", async () => {
  const { provider, to, id, runtime, opened } =
    await movedConversation("other");
  expect(opened.session.modelSelection).toMatchObject({
    providerId: "verify",
    modelId: "small",
  });
  await expect(runtime.prompt(id, "go on")).rejects.toThrow(
    "small is not available on this device",
  );
  expect(provider.requests).toHaveLength(1);

  await runtime.selectModel(to.location.agentDir, "verify", "other", "off", id);
  await answered(runtime, id, "go on");
  expect(provider.requests).toHaveLength(2);
}, 30_000);

// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { findSessionFiles } from "../../main/sessionMove/sessionPackage";
import { ProjectSessionService } from "../../main/sessions";
import { SESSION_FORK_NOTICE } from "../../shared/sessionFork";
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

async function project(port: number) {
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-forked-"));
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const agentDir = path.join(root, "agent");
  const cwd = path.join(root, "source");
  const sessionsRoot = path.join(root, "project", "sessions");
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
              id: "small",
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
    JSON.stringify({ defaultProvider: "verify", defaultModel: "small" }),
  );
  return {
    cacheRoot: path.join(root, "project", "cache"),
    cwd,
    sessionsRoot,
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

it("sends a copy the original's request prefix, then says it is a copy once", async () => {
  const provider = await mockProvider();
  const { cacheRoot, cwd, sessionsRoot, location } = await project(
    provider.port,
  );
  const runtime = testRuntime();
  const { session } = await runtime.createSession(location);
  await answered(runtime, session.id, "hi");

  const sessions = await ProjectSessionService.create({
    cacheRoot,
    cwd,
    sessionsRoot,
  });
  cleanups.push(() => sessions.dispose());
  const copy = await sessions.forkSession(session.id, "hi (copy)");
  const files = await findSessionFiles(sessionsRoot, new Set([copy.id]));
  await runtime.openSession(location, files.get(copy.id)!);

  // The original goes on, and so does its copy.
  await answered(runtime, session.id, "go on");
  await answered(runtime, copy.id, "go on");

  const [first, original, copied] = provider.requests as [
    ProviderRequest,
    ProviderRequest,
    ProviderRequest,
  ];
  expect(JSON.stringify(copied.tools)).toBe(JSON.stringify(first.tools));
  expect(copied.messages.slice(0, first.messages.length + 1)).toEqual(
    original.messages.slice(0, first.messages.length + 1),
  );
  const added = JSON.stringify(copied.messages.slice(first.messages.length));
  expect(added).toContain("This session is a fork");
  expect(JSON.stringify(original.messages)).not.toContain(
    "This session is a fork",
  );

  // Said once; the next message only adds itself.
  await answered(runtime, copy.id, "and on");
  const next = provider.requests[3];
  expect(next.messages.slice(0, copied.messages.length)).toEqual(
    copied.messages,
  );
  expect(
    JSON.stringify(next.messages.slice(copied.messages.length)),
  ).not.toContain(SESSION_FORK_NOTICE.split("\n")[1]);
}, 30_000);

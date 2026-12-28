// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { PineAgentRuntime } from "../runtime";

/** A chat completions request body as the provider receives it. */
interface ProviderRequest {
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}
type Delta = Record<string, unknown>;

const cleanups: (() => unknown)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/**
 * A session on an OpenAI-compatible provider whose first answer starts with
 * `first` and, unless that is a tool call, never ends; later ones are "OK.".
 */
async function startSession(first: Delta) {
  const requests: ProviderRequest[] = [];
  const server = http.createServer((request, response) => {
    request.setEncoding("utf8");
    let body = "";
    request.on("data", (chunk: string) => (body += chunk));
    request.on("end", () => {
      const payload = JSON.parse(body) as ProviderRequest;
      // Conversation turns only; a title request has just its own tool.
      const isTurn = payload.tools?.some(
        (tool) => tool.function.name === "read",
      );
      if (isTurn) requests.push(payload);
      const isFirst = isTurn && requests.length === 1;
      response.writeHead(200, { "content-type": "text/event-stream" });
      const send = (delta: Delta, finish_reason: string | null) =>
        response.write(
          `data: ${JSON.stringify({
            id: "mock",
            object: "chat.completion.chunk",
            created: 0,
            model: "mock",
            choices: [{ index: 0, delta, finish_reason }],
          })}\n\n`,
        );
      send(isFirst ? first : { role: "assistant", content: "OK." }, null);
      if (isFirst && !first.tool_calls) return;
      send({}, isFirst ? "tool_calls" : "stop");
      response.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(() => {
    server.closeAllConnections();
    server.close();
  });

  const root = await mkdtemp(path.join(os.tmpdir(), "pine-send-staged-"));
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "source"),
    folders: [{ access: "read-write" as const, path: root }],
    sessionsRoot: path.join(root, "sessions"),
    temporaryWorkspace: true as const,
  };
  await mkdir(location.agentDir, { recursive: true });
  await mkdir(location.cwd, { recursive: true });
  await writeFile(
    path.join(location.agentDir, "models.json"),
    JSON.stringify({
      providers: {
        verify: {
          api: "openai-completions",
          apiKey: "verify-key",
          baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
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
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({ defaultProvider: "verify", defaultModel: "small" }),
  );

  const events: { type: string; state?: string; messages?: unknown }[] = [];
  const runtime: PineAgentRuntime = new PineAgentRuntime({
    emit: (event) => {
      events.push(event);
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
  cleanups.push(() => runtime.dispose());
  const { session } = await runtime.createSession(location);
  await runtime.prompt(session.id, "Start", undefined, [], "YOLO");
  return {
    runtime,
    sessionId: session.id,
    requests,
    events,
    staged: () =>
      events.filter((event) => event.type === "steering-queue").at(-1)
        ?.messages,
  };
}

function text(content: unknown): string {
  return typeof content === "string"
    ? content
    : ((content ?? []) as { text?: string }[])
        .map((part) => part.text ?? "")
        .join("");
}

const STAGED = ["First addition", "Second addition", "Third addition"];

/** The staged messages of a request, in the order the model reads them. */
function stagedIn(request: ProviderRequest): string[] {
  return request.messages
    .filter(({ role }) => role === "user")
    .map(({ content }) => text(content))
    .filter((content) => STAGED.includes(content));
}

/** The second request only adds to the first, so its cache still counts. */
function expectSharedPrefix([first, second]: ProviderRequest[]): void {
  expect(second.tools).toEqual(first.tools);
  expect(second.messages.slice(0, first.messages.length)).toEqual(
    first.messages,
  );
}

it("sends every staged message in order in the next request", async () => {
  const { runtime, sessionId, requests, events, staged } = await startSession({
    role: "assistant",
    content: "Working on it",
  });
  await vi.waitFor(() =>
    expect(events.some(({ type }) => type === "message-update")).toBe(true),
  );
  for (const message of STAGED)
    await runtime.prompt(sessionId, message, "steer", [], "YOLO");
  expect(staged()).toEqual(STAGED);

  await Promise.all([
    runtime.sendSteeringNow(sessionId),
    runtime.sendSteeringNow(sessionId),
  ]);
  await vi.waitFor(() => {
    expect(staged()).toEqual([]);
    expect(requests).toHaveLength(2);
    expect(
      events.filter(({ type }) => type === "run-state").at(-1)?.state,
    ).toBe("idle");
  });
  expect(requests).toHaveLength(2);
  expect(stagedIn(requests[1])).toEqual(STAGED);
  expectSharedPrefix(requests);
});

it("delivers every staged message once a running command has moved to the background", async () => {
  const { runtime, sessionId, requests, events, staged } = await startSession({
    role: "assistant",
    tool_calls: [
      {
        index: 0,
        id: "call-1",
        type: "function",
        function: {
          name: "privileged_bash",
          arguments: JSON.stringify({
            command: "sleep 20",
            description: "Wait",
          }),
        },
      },
    ],
  });
  await vi.waitFor(() =>
    expect(events.some(({ type }) => type === "tool-start")).toBe(true),
  );
  for (const message of STAGED)
    await runtime.prompt(sessionId, message, "steer", [], "YOLO");
  // The command can move once it has started.
  const { foregroundPromoter } = (
    runtime as unknown as {
      liveSessions: Map<
        string,
        { foregroundPromoter: { waiting: Map<string, unknown> } }
      >;
    }
  ).liveSessions.get(sessionId)!;
  await vi.waitFor(() =>
    expect(foregroundPromoter.waiting.has("call-1")).toBe(true),
  );
  await runtime.sendSteeringNow(sessionId);

  await vi.waitFor(() => expect(requests).toHaveLength(2), { timeout: 3_000 });
  expect(staged()).toEqual([]);
  expect(events.some(({ state }) => state === "aborting")).toBe(false);
  expect(requests[1].messages.some(({ role }) => role === "tool")).toBe(true);
  expect(stagedIn(requests[1])).toEqual(STAGED);
  expectSharedPrefix(requests);
});

// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../shared/agent";
import { parseMessageBlocks, transcriptRole } from "../../shared/sessions";
import { PineAgentRuntime } from "../runtime";

interface ProviderRequest {
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}

const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** Answers "OK.", or first calls `read` when `callsTool` says so. */
async function setup() {
  const requests: ProviderRequest[] = [];
  const hooks: {
    onRequest?: (count: number) => Promise<void>;
    callsTool?: (count: number) => boolean;
  } = {};
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-session-updates-"));
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const file = path.join(root, "source", "note.txt");
  const answer = async (body: string, response: http.ServerResponse) => {
    const payload = JSON.parse(body) as ProviderRequest;
    // A title request has just its own tool.
    const conversation = payload.tools?.some(
      (tool) => tool.function.name === "read",
    );
    if (conversation) requests.push(payload);
    const count = requests.length;
    if (conversation) await hooks.onRequest?.(count);
    const usesTool = conversation && hooks.callsTool?.(count);
    response.writeHead(200, { "content-type": "text/event-stream" });
    for (const choice of [
      {
        delta: usesTool
          ? {
              role: "assistant",
              tool_calls: [
                {
                  index: 0,
                  id: `call-${count}`,
                  type: "function",
                  function: {
                    name: "read",
                    arguments: JSON.stringify({ path: file }),
                  },
                },
              ],
            }
          : { role: "assistant", content: "OK." },
        finish_reason: null,
      },
      { delta: {}, finish_reason: usesTool ? "tool_calls" : "stop" },
    ])
      response.write(
        `data: ${JSON.stringify({ id: "mock", object: "chat.completion.chunk", created: 0, model: "mock", choices: [{ index: 0, ...choice }] })}\n\n`,
      );
    response.end("data: [DONE]\n\n");
  };
  const server = http.createServer((request, response) => {
    request.setEncoding("utf8");
    let body = "";
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    request.on("end", () => void answer(body, response));
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(
    () => new Promise<void>((resolve) => server.close(() => resolve())),
  );
  const location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "source"),
    folders: [{ access: "read-write" as const, path: root }],
    sessionsRoot: path.join(root, "sessions"),
  };
  await mkdir(location.agentDir, { recursive: true });
  await mkdir(location.cwd, { recursive: true });
  await writeFile(file, "note");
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

  // Main's side: updates it holds until the session has them.
  const held: string[] = [];
  const events: PineAgentEvent[] = [];
  const runtime: PineAgentRuntime = new PineAgentRuntime({
    emit: (event) => {
      if (event.type !== "host-request") {
        events.push(event as PineAgentEvent);
        return;
      }
      const { request } = event;
      if (request.kind === "session" && request.operation.op === "updates") {
        const { except } = request.operation;
        const ids = held.filter((id) => !except.includes(id));
        runtime.resolveHostRequest(event.requestId, {
          ok: true,
          response: {
            kind: "session",
            result: {
              op: "updates",
              updates: ids.length
                ? { ids, content: `<sub-session-updates>${ids.join()}` }
                : null,
            },
          },
        });
      } else if (
        request.kind === "session" &&
        request.operation.op === "updates-stored"
      ) {
        for (const id of request.operation.ids)
          held.splice(held.indexOf(id), 1);
        runtime.resolveHostRequest(event.requestId, {
          ok: true,
          response: { kind: "session", result: { op: "updates-stored" } },
        });
      } else if (request.kind === "live-context") {
        runtime.resolveHostRequest(event.requestId, {
          ok: true,
          response: {
            kind: "live-context",
            result: { op: "increment", increment: null },
          },
        });
      } else {
        runtime.resolveHostRequest(event.requestId, {
          ok: true,
          response: { kind: "approximate-location", location: null },
        });
      }
    },
  });
  cleanups.push(async () => {
    await runtime.dispose();
  });
  const created = await runtime.createSession(location);
  const id = created.session.id;
  const { session } = (
    runtime as unknown as {
      liveSessions: Map<
        string,
        { session: { prompt(text: string): Promise<void> } }
      >;
    }
  ).liveSessions.get(id)!;
  return {
    runtime,
    id,
    requests,
    hooks,
    held,
    events,
    sessionFile: created.sessionFile!,
    prompt: (text: string) => session.prompt(text),
  };
}

function updatesIn(request: ProviderRequest): number[] {
  return request.messages.flatMap((message, index) =>
    JSON.stringify(message.content).includes("<sub-session-updates>")
      ? [index]
      : [],
  );
}

function expectPrefixExtension(before: ProviderRequest, next: ProviderRequest) {
  expect(JSON.stringify(next.tools)).toBe(JSON.stringify(before.tools));
  expect(next.messages.length).toBeGreaterThan(before.messages.length);
  expect(JSON.stringify(next.messages.slice(0, before.messages.length))).toBe(
    JSON.stringify(before.messages),
  );
}

describe("sub-session updates in provider requests", () => {
  it("wait for an idle session's next message and stay as sent", async () => {
    const { runtime, id, requests, held, events, prompt, sessionFile } =
      await setup();
    await prompt("Hi");
    held.push("a", "b");
    await expect(runtime.deliverSessionUpdates(id)).resolves.toEqual({
      delivered: false,
    });
    expect(requests).toHaveLength(1);

    await prompt("What is new?");
    expect(updatesIn(requests[1])).toHaveLength(1);
    expect(JSON.stringify(requests[1])).toContain("<sub-session-updates>a,b");
    await vi.waitFor(() => expect(held).toEqual([]));
    expect(await readFile(sessionFile, "utf8")).toContain(
      '"customType":"pine.session-updates"',
    );

    await prompt("Go on");
    expect(updatesIn(requests[2])).toEqual(updatesIn(requests[1]));
    expectPrefixExtension(requests[0], requests[1]);
    expectPrefixExtension(requests[1], requests[2]);

    // Nothing of it shows in the transcript.
    const messages = events.flatMap((event) =>
      event.type === "message-start" ? [event.message] : [],
    );
    const hidden = messages.filter((message) =>
      JSON.stringify(message).includes("pine.session-updates"),
    );
    for (const message of hidden) {
      expect(transcriptRole(message)).toBeNull();
      expect(parseMessageBlocks(message)).toEqual([]);
    }
  });

  it("reach a working session before its next step", async () => {
    const { runtime, id, requests, hooks, held, prompt } = await setup();
    hooks.callsTool = (count) => count === 1;
    hooks.onRequest = async (count) => {
      if (count !== 1) return;
      held.push("a");
      await expect(runtime.deliverSessionUpdates(id)).resolves.toEqual({
        delivered: true,
      });
    };
    await prompt("Read the note");
    expect(requests).toHaveLength(2);
    expect(updatesIn(requests[0])).toEqual([]);
    // After the tool's result, so the call and its result stay together.
    expect(updatesIn(requests[1])).toEqual([requests[1].messages.length - 1]);
    expectPrefixExtension(requests[0], requests[1]);
    await vi.waitFor(() => expect(held).toEqual([]));
  });

  it("do not make a session that is on its last step go on", async () => {
    const { runtime, id, requests, hooks, held, prompt } = await setup();
    hooks.onRequest = async (count) => {
      if (count !== 1) return;
      held.push("a");
      await runtime.deliverSessionUpdates(id);
    };
    await prompt("Hi");
    expect(requests).toHaveLength(1);
    await prompt("And now?");
    expect(requests).toHaveLength(2);
    expect(updatesIn(requests[1])).toHaveLength(1);
    expectPrefixExtension(requests[0], requests[1]);
  });
});

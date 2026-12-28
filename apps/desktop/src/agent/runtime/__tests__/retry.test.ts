// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  createAssistantMessageEventStream,
  type AssistantMessage,
} from "@earendil-works/pi-ai";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import { UI_WORKBENCH_STATE_TOOL_NAME } from "../../../shared/workbench";
import { PineAgentRuntime } from "../../runtime";
import { PINE_RETRY_MESSAGE } from "../retry";

const directories: string[] = [];
const runtimes: PineAgentRuntime[] = [];

afterEach(async () => {
  for (const runtime of runtimes.splice(0)) await runtime.dispose();
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

type Reply = "tool" | "text" | { error: string };

/** A session whose model gives `replies` in order, recording each request. */
async function setup(replies: Reply[]) {
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-retry-"));
  directories.push(root);
  const location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "source"),
    folders: [
      { access: "read-write" as const, path: path.join(root, "source") },
    ],
    sessionsRoot: path.join(root, "sessions"),
  };
  await mkdir(location.cwd, { recursive: true });
  await mkdir(location.agentDir, { recursive: true });
  await writeFile(
    path.join(location.agentDir, "models.json"),
    JSON.stringify({
      providers: {
        verify: {
          api: "openai-completions",
          apiKey: "verify-key",
          baseUrl: "http://127.0.0.1:1/v1",
          models: [{ id: "tools", input: ["text"] }],
        },
      },
    }),
  );
  await writeFile(
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: "verify",
      defaultModel: "tools",
      retry: { enabled: true, maxRetries: 1, baseDelayMs: 1 },
    }),
  );
  const events: PineAgentEvent[] = [];
  const requests: unknown[][] = [];

  function start() {
    const runtime = new PineAgentRuntime({
      emit: (event) => {
        if (event.type === "host-request") {
          runtime.resolveHostRequest(event.requestId, {
            ok: false,
            error: "Not available in this test.",
          });
          return;
        }
        events.push(event as PineAgentEvent);
      },
    });
    runtimes.push(runtime);
    return runtime;
  }

  function sessionOf(runtime: PineAgentRuntime, sessionId: string) {
    const { session } = (
      runtime as unknown as {
        liveSessions: Map<string, { session: AgentSession }>;
      }
    ).liveSessions.get(sessionId)!;
    session.setSessionName("Retry");
    session.agent.streamFunction = (model, context) => {
      requests.push(JSON.parse(JSON.stringify(context.messages)) as unknown[]);
      const reply = replies.shift() ?? "text";
      const failed = typeof reply === "object";
      const response: AssistantMessage = {
        role: "assistant",
        api: model.api,
        provider: model.provider,
        model: model.id,
        timestamp: Date.now(),
        usage: {
          input: 100,
          output: 1,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 101,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
        },
        stopReason: failed ? "error" : reply === "tool" ? "toolUse" : "stop",
        ...(failed ? { errorMessage: reply.error } : {}),
        content:
          reply === "tool"
            ? [
                {
                  type: "toolCall",
                  id: "call-1",
                  name: UI_WORKBENCH_STATE_TOOL_NAME,
                  arguments: {},
                },
              ]
            : [{ type: "text", text: failed ? "Partial" : "Done." }],
      };
      const stream = createAssistantMessageEventStream();
      stream.push({ type: "start", partial: response });
      if (failed)
        stream.push({ type: "error", reason: "error", error: response });
      else
        stream.push({
          type: "done",
          reason: reply === "tool" ? "toolUse" : "stop",
          message: response,
        });
      stream.end();
      return stream;
    };
    return session;
  }

  const runtime = start();
  const created = await runtime.createSession(location);
  const sessionId = created.session.id;
  const session = sessionOf(runtime, sessionId);
  return {
    events,
    location,
    requests,
    runtime,
    session,
    sessionId,
    sessionOf,
    start,
  };
}

const errorsOf = (events: PineAgentEvent[]) =>
  events.filter((event) => event.type === "session-error");

describe("retrying a failed run", () => {
  it("repeats the failed request unchanged and keeps finished tool calls", async () => {
    const { events, requests, runtime, session, sessionId } = await setup([
      "tool",
      { error: "401 invalid api key" },
    ]);
    await session.prompt("Check the workbench.");
    expect(requests).toHaveLength(2);

    expect(runtime.retry(sessionId)).toMatchObject({ accepted: true });
    await session.waitForIdle();

    expect(requests).toHaveLength(3);
    expect(requests[2]).toEqual(requests[1]);
    expect(events.filter((event) => event.type === "tool-start")).toHaveLength(
      1,
    );
    await vi.waitFor(() =>
      expect(
        events.filter((event) => event.type === "run-state").at(-1),
      ).toMatchObject({ state: "idle" }),
    );

    // The message that started the retry never reaches the model later either.
    await session.prompt("Go on.");
    expect(requests[3]?.slice(0, requests[2].length)).toEqual(requests[2]);
    expect(JSON.stringify(requests[3])).not.toContain(PINE_RETRY_MESSAGE);
    expect(requests[3]?.slice(requests[2].length)).toEqual([
      expect.objectContaining({ role: "assistant" }),
      expect.objectContaining({ role: "user" }),
    ]);
  });

  it("offers a retry once automatic retries ran out", async () => {
    const overloaded = { error: "529 overloaded_error" };
    const { events, requests, runtime, session, sessionId } = await setup([
      overloaded,
      overloaded,
    ]);
    await session.prompt("Hello.");
    expect(requests).toHaveLength(2);
    expect(errorsOf(events)).toEqual([
      expect.objectContaining({ retryable: true }),
    ]);

    runtime.retry(sessionId);
    await session.waitForIdle();
    expect(requests).toHaveLength(3);
    expect(requests[2]).toEqual(requests[0]);
  });

  it("can retry again after the retry fails", async () => {
    const { requests, runtime, session, sessionId } = await setup([
      { error: "401 invalid api key" },
      { error: "401 invalid api key" },
    ]);
    await session.prompt("Hello.");
    runtime.retry(sessionId);
    await session.waitForIdle();
    runtime.retry(sessionId);
    await session.waitForIdle();
    expect(requests).toHaveLength(3);
    expect(requests[2]).toEqual(requests[0]);
  });

  it("retries after the session is reopened", async () => {
    const context = await setup(["tool", { error: "401 invalid api key" }]);
    await context.session.prompt("Check the workbench.");
    const file = context.session.sessionFile!;
    await context.runtime.dispose();

    const reopened = context.start();
    await reopened.openSession(context.location, file);
    const session = context.sessionOf(reopened, context.sessionId);
    reopened.retry(context.sessionId);
    await session.waitForIdle();
    expect(context.requests[2]).toEqual(context.requests[1]);
  });

  it.each([
    ["an unanswered request", "user"],
    ["a tool call without a result", "assistant"],
  ])("continues a turn cut off at %s", async (_name, last) => {
    const context = await setup(["tool", "text"]);
    await context.session.prompt("Check the workbench.");
    const file = context.session.sessionFile!;
    await context.runtime.dispose();
    // What the file holds when the process was killed in the middle.
    const lines = (await readFile(file, "utf8")).trimEnd().split("\n");
    const end = lines.findIndex(
      (line) =>
        (JSON.parse(line) as { message?: { role: string } }).message?.role ===
        last,
    );
    await writeFile(file, `${lines.slice(0, end + 1).join("\n")}\n`);

    const reopened = context.start();
    await reopened.openSession(context.location, file);
    const session = context.sessionOf(reopened, context.sessionId);
    reopened.retry(context.sessionId);
    await session.waitForIdle();
    const request = JSON.stringify(context.requests.at(-1));
    expect(request).toContain("Check the workbench.");
    expect(request).toContain("Pine was stopped");
    expect(() => reopened.retry(context.sessionId)).toThrow("did not fail");
  });

  it("refuses when the last response did not fail", async () => {
    const { runtime, session, sessionId } = await setup(["text"]);
    expect(() => runtime.retry(sessionId)).toThrow("did not fail");
    await session.prompt("Hello.");
    expect(() => runtime.retry(sessionId)).toThrow("did not fail");
  });

  it("refuses while the session is running", async () => {
    const { runtime, session, sessionId } = await setup([
      { error: "401 invalid api key" },
    ]);
    await session.prompt("Hello.");
    runtime.retry(sessionId);
    expect(() => runtime.retry(sessionId)).toThrow("Wait for the current");
    await session.waitForIdle();
  });
});

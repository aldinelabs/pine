// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import { PineAgentRuntime } from "../../runtime";
import { ASSISTANT_SYSTEM_PROMPT, markWeChatMessage } from "../prompt";
import { ASSISTANT_TOOL_NAMES } from "../tools";
import { MEMORY_SYSTEM_PROMPT } from "../../memory/prompt";
import { serializeAttachmentMessage } from "../../../shared/attachments";
import { assistantAttachmentId } from "../../../shared/assistant";
import { ASSISTANT_IDLE_RESET_MS } from "../context";
import { WECHAT_QUOTE_LABELS } from "../../../shared/wechatRemote";

/**
 * The Assistant's conversation run end to end against a mock provider: what
 * the model is offered, and what happens when it reaches for a tool it does
 * not have (docs/orchestrator-proposal.md §3.4).
 */

interface ProviderRequest {
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}

type Reply =
  | { text: string; until?: Promise<unknown> }
  | { toolCall: { name: string; arguments: Record<string, unknown> } };

interface TestSession {
  prompt(text: string): Promise<void>;
  messages: { role: string; toolName?: string; content?: unknown }[];
  getActiveToolNames(): string[];
}

const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

function chunk(delta: Record<string, unknown>, finishReason: string | null) {
  return `data: ${JSON.stringify({
    id: "mock",
    object: "chat.completion.chunk",
    created: 0,
    model: "mock",
    choices: [{ index: 0, delta, finish_reason: finishReason }],
  })}\n\n`;
}

/** Records the Assistant's requests and answers each with the next reply. */
async function mockProvider(replies: Reply[]) {
  const requests: ProviderRequest[] = [];
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (data: Buffer) => {
      body += data.toString();
    });
    request.on("end", () => {
      const payload = JSON.parse(body) as ProviderRequest;
      const conversation = payload.tools?.some(
        (tool) => tool.function.name === ASSISTANT_TOOL_NAMES[0],
      );
      // Title requests and the like get a plain answer and are not recorded.
      const reply = conversation
        ? (replies.shift() ?? { text: "OK." })
        : { text: "OK." };
      if (conversation) requests.push(payload);
      response.writeHead(200, { "content-type": "text/event-stream" });
      if ("text" in reply) {
        response.write(chunk({ role: "assistant", content: reply.text }, null));
        if (reply.until) {
          // The turn goes on until the test lets it end, or stops it.
          void reply.until.then(() => {
            response.write(chunk({}, "stop"));
            response.end("data: [DONE]\n\n");
          });
          return;
        }
        response.write(chunk({}, "stop"));
      } else {
        response.write(
          chunk(
            {
              role: "assistant",
              tool_calls: [
                {
                  index: 0,
                  id: "call_1",
                  type: "function",
                  function: {
                    name: reply.toolCall.name,
                    arguments: JSON.stringify(reply.toolCall.arguments),
                  },
                },
              ],
            },
            null,
          ),
        );
        response.write(chunk({}, "tool_calls"));
      }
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

async function assistantLocation(port: number) {
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-assistant-"));
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const location = {
    agentDir: path.join(root, "agent"),
    // A new session in No Project, flagged as the Orchestrator's.
    cwd: path.join(root, "no-project", "workspace"),
    folders: [],
    sessionsRoot: path.join(root, "no-project", "sessions"),
    temporaryWorkspace: true,
    orchestrator: true,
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
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({ defaultProvider: "verify", defaultModel: "small" }),
  );
  return location;
}

/** A runtime whose host answers the Assistant's overview with an empty Pine. */
function testRuntime(hostRequests: PineAgentEvent[] = []) {
  const runtime: PineAgentRuntime = new PineAgentRuntime({
    emit: (event) => {
      if (event.type !== "host-request") return;
      hostRequests.push(event);
      runtime.resolveHostRequest(
        event.requestId,
        event.request.kind === "assistant"
          ? {
              ok: true,
              response: {
                kind: "assistant",
                result: {
                  op: "overview",
                  overview: {
                    projects: [],
                    active: [],
                    dispatched: [],
                    watched: [],
                    pendingApprovals: 0,
                  },
                },
              },
            }
          : { ok: false, error: "Not available in this test." },
      );
    },
  });
  cleanups.push(async () => {
    await runtime.dispose();
  });
  return runtime;
}

function liveSession(runtime: PineAgentRuntime, sessionId: string) {
  return (
    runtime as unknown as {
      liveSessions: Map<string, { session: TestSession }>;
    }
  ).liveSessions.get(sessionId)!.session;
}

function text(content: unknown): string {
  return typeof content === "string"
    ? content
    : (content as { text?: string }[]).map((part) => part.text ?? "").join("");
}

describe("the Assistant's conversation", () => {
  it("offers the model exactly the allowlisted tools and its own prompt", async () => {
    const provider = await mockProvider([{ text: "OK." }]);
    const runtime = testRuntime();
    const location = await assistantLocation(provider.port);
    const created = await runtime.createSession(location);
    const session = liveSession(runtime, created.session.id);

    await session.prompt("看看现在都在跑什么");

    const [request] = provider.requests;
    expect(request?.tools?.map((tool) => tool.function.name)).toEqual([
      ...ASSISTANT_TOOL_NAMES,
    ]);
    for (const name of ["bash", "read", "write", "edit", "web_search"])
      expect(session.getActiveToolNames()).not.toContain(name);
    const system = text(
      request?.messages.find((message) => message.role === "system")?.content,
    );
    expect(system.startsWith(ASSISTANT_SYSTEM_PROMPT)).toBe(true);
    // Memory is on by default: the ordinary guide follows its own prompt.
    expect(system).toContain(MEMORY_SYSTEM_PROMPT);
    expect(system).not.toContain("privileged_bash");
  });

  it("stays the Orchestrator's when reopened, by the flag in its file", async () => {
    const provider = await mockProvider([{ text: "OK." }, { text: "OK." }]);
    const location = await assistantLocation(provider.port);
    const first = testRuntime();
    const created = await first.createSession(location);
    expect(created.session.orchestrator).toBe(true);
    const session = liveSession(first, created.session.id);
    await session.prompt("你好");
    const file = (
      session as unknown as {
        sessionManager: { getSessionFile(): string | undefined };
      }
    ).sessionManager.getSessionFile();
    if (!file) throw new Error("The session was not saved.");
    await first.dispose();

    // Opened like any No Project session, without the create-time flag.
    const second = testRuntime();
    const reopened = await second.openSession(
      { ...location, orchestrator: false },
      file,
    );
    expect(reopened.session.orchestrator).toBe(true);
    const again = liveSession(second, reopened.session.id);
    await again.prompt("还在吗");
    expect(
      provider.requests[1]?.tools?.map((tool) => tool.function.name),
    ).toEqual([...ASSISTANT_TOOL_NAMES]);
  });

  it("keeps the prompt and tools fixed while desktop and WeChat messages mix", async () => {
    const provider = await mockProvider([
      { text: "OK." },
      { text: "OK." },
      { text: "OK." },
    ]);
    const runtime = testRuntime();
    const location = await assistantLocation(provider.port);
    const created = await runtime.createSession(location);
    const session = liveSession(runtime, created.session.id);

    await session.prompt("看看现在都在跑什么");
    await session.prompt(markWeChatMessage("导航那个好了没"));
    await session.prompt("把周报的会话打开");

    expect(provider.requests).toHaveLength(3);
    const systems = provider.requests.map((request) =>
      text(
        request.messages.find((message) => message.role === "system")?.content,
      ),
    );
    expect(new Set(systems).size).toBe(1);
    expect(systems[0]?.startsWith(ASSISTANT_SYSTEM_PROMPT)).toBe(true);
    for (const request of provider.requests)
      expect(request.tools?.map((tool) => tool.function.name)).toEqual([
        ...ASSISTANT_TOOL_NAMES,
      ]);
    // The WeChat mark rides on the user message itself, not the prompt.
    const users = provider.requests[2]?.messages
      .filter((message) => message.role === "user")
      .map((message) => text(message.content));
    expect(users).toContain(markWeChatMessage("导航那个好了没"));
  });

  it("shows the model only what attachments are, and keeps them in the transcript", async () => {
    const provider = await mockProvider([{ text: "OK." }]);
    const runtime = testRuntime();
    const location = await assistantLocation(provider.port);
    const created = await runtime.createSession(location);
    const session = liveSession(runtime, created.session.id);
    const attachment = {
      name: "q3.csv",
      path: "/Users/me/Private/finance/q3.csv",
      extension: "csv",
      kind: "file" as const,
      size: 4096,
      modifiedAt: "2026-11-20T00:00:00.000Z",
    };
    const sent = serializeAttachmentMessage(
      [attachment],
      markWeChatMessage("交给财务项目分析"),
    );

    await session.prompt(sent);

    const request = provider.requests[0];
    const user = request?.messages
      .filter((message) => message.role === "user")
      .map((message) => text(message.content))
      .find((content) => content.includes("交给财务项目分析"));
    expect(user).toBe(
      [
        "[WeChat]",
        "<attachments>",
        `- ${assistantAttachmentId(attachment)}: q3.csv (csv file, 4 KB)`,
        "</attachments>",
        "",
        "交给财务项目分析",
      ].join("\n"),
    );
    expect(JSON.stringify(request?.messages)).not.toContain("/Users/me");
    expect(request?.tools?.map((tool) => tool.function.name)).toEqual([
      ...ASSISTANT_TOOL_NAMES,
    ]);
    const stored = session.messages.find((message) => message.role === "user");
    expect(text(stored?.content)).toBe(sent);
  });

  it("refuses a tool that is not on the list, and runs one that is", async () => {
    const provider = await mockProvider([
      { toolCall: { name: "bash", arguments: { command: "ls ~" } } },
      { toolCall: { name: "pine_overview", arguments: {} } },
      { text: "Nothing is running." },
    ]);
    const hostRequests: PineAgentEvent[] = [];
    const runtime = testRuntime(hostRequests);
    const location = await assistantLocation(provider.port);
    const created = await runtime.createSession(location);
    const session = liveSession(runtime, created.session.id);

    await session.prompt("列一下我的主目录");

    const results = session.messages.filter(
      (message) => message.role === "toolResult",
    );
    expect(results.map((result) => result.toolName)).toEqual([
      "bash",
      "pine_overview",
    ]);
    // Never registered, so it cannot run (the guard is the second line,
    // tested on its own in assistantTools.test.ts).
    expect(text(results[0]?.content)).toBe("Tool bash not found");
    expect(text(results[1]?.content)).toContain("Projects:");
    expect(
      hostRequests.map(
        (event) => event.type === "host-request" && event.request.kind,
      ),
    ).toEqual(["assistant"]);
    // Three requests, and the tool list never changed between them.
    expect(provider.requests).toHaveLength(3);
    for (const request of provider.requests)
      expect(request.tools?.map((tool) => tool.function.name)).toEqual([
        ...ASSISTANT_TOOL_NAMES,
      ]);
  });

  it.each(["auto-approve", "let-me-review"] as const)(
    "has acting on a session it did not dispatch reviewed as %s says",
    async (approvalMode) => {
      const provider = await mockProvider([
        {
          toolCall: {
            name: "ui_session_send",
            arguments: { projectId: "p", sessionId: "s", message: "Go on" },
          },
        },
        { text: "Sent." },
      ]);
      const sent: string[] = [];
      const asked: string[] = [];
      const runtime: PineAgentRuntime = new PineAgentRuntime({
        emit: (event) => {
          if (event.type === "approval-request") {
            asked.push(event.toolName);
            queueMicrotask(() =>
              runtime.resolveApproval(event.requestId, { kind: "allow" }),
            );
          }
          if (event.type !== "host-request") return;
          const { request } = event;
          if (request.kind !== "assistant") return;
          sent.push(request.operation.op);
          runtime.resolveHostRequest(event.requestId, {
            ok: true,
            response: {
              kind: "assistant",
              result:
                request.operation.op === "session"
                  ? {
                      op: "session",
                      session: {
                        sessionId: "s",
                        projectId: "p",
                        projectName: "Blog",
                        state: "idle",
                        dispatched: false,
                        watched: false,
                      },
                    }
                  : { op: "session-send", delivered: "turn" },
            },
          });
        },
      });
      cleanups.push(async () => {
        await runtime.dispose();
      });
      const created = await runtime.createSession(
        await assistantLocation(provider.port),
      );
      const { id } = created.session;
      runtime.setSessionApprovalMode(id, approvalMode);
      const judge = vi
        .spyOn(
          runtime as unknown as {
            runJudge: (
              live: unknown,
              requests: { toolCallId: string; trigger: string }[],
            ) => Promise<unknown>;
          },
          "runJudge",
        )
        .mockImplementation((_live, requests) =>
          Promise.resolve(
            requests.map(({ toolCallId }) => ({
              toolCallId,
              verdict: "allow",
              scope: "once",
            })),
          ),
        );

      await liveSession(runtime, id).prompt("Tell that session to go on");

      const isAuto = approvalMode === "auto-approve";
      expect(judge).toHaveBeenCalledTimes(isAuto ? 1 : 0);
      expect(asked).toEqual(isAuto ? [] : ["ui_session_send"]);
      expect(sent).toEqual(["session", "session-send"]);
    },
  );

  it("offers the management tools of P3 but none that delete or author", async () => {
    const provider = await mockProvider([
      {
        toolCall: { name: "ui_project_delete", arguments: { projectId: "x" } },
      },
      { toolCall: { name: "automation_save", arguments: {} } },
      { text: "I can't do that here." },
    ]);
    const hostRequests: PineAgentEvent[] = [];
    const runtime = testRuntime(hostRequests);
    const location = await assistantLocation(provider.port);
    const created = await runtime.createSession(location);
    const session = liveSession(runtime, created.session.id);

    await session.prompt("把旧项目删了，再建个自动化");

    const offered = provider.requests[0]?.tools?.map(
      (tool) => tool.function.name,
    );
    for (const name of [
      "settings_read",
      "automation_list",
      "automation_get",
      "automation_set_enabled",
      "automation_run_now",
      "ui_project_list",
      "ui_project_create",
      "ui_project_update",
      "ui_session_send",
      "ui_session_stop",
      "ui_session_rename",
    ])
      expect(offered).toContain(name);
    const results = session.messages.filter(
      (message) => message.role === "toolResult",
    );
    expect(results.map((result) => text(result.content))).toEqual([
      "Tool ui_project_delete not found",
      "Tool automation_save not found",
    ]);
    expect(hostRequests).toEqual([]);
    for (const request of provider.requests)
      expect(request.tools?.map((tool) => tool.function.name)).toEqual([
        ...ASSISTANT_TOOL_NAMES,
      ]);
  });

  it("works in an empty directory it leaves empty", async () => {
    const provider = await mockProvider([{ text: "OK." }]);
    const runtime = testRuntime();
    const location = await assistantLocation(provider.port);
    const created = await runtime.createSession(location);

    await liveSession(runtime, created.session.id).prompt("hi");

    expect(await readdir(location.cwd)).toEqual([]);
  });

  it("starts a turn after a long absence with only the latest turns, and finds a quoted older one", async () => {
    const provider = await mockProvider([]);
    const runtime = testRuntime();
    const location = await assistantLocation(provider.port);
    const created = await runtime.createSession(location);
    const session = liveSession(runtime, created.session.id) as TestSession & {
      waitForIdle(): Promise<void>;
    };
    const send = async (message: string) => {
      await runtime.prompt(created.session.id, message);
      await session.waitForIdle();
    };
    const filler = "x".repeat(8_000);
    await send(`Which course goes first? The Rust course. ${filler}`);
    for (let turn = 1; turn < 6; turn += 1)
      await send(`turn ${turn} ${filler}`);

    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + ASSISTANT_IDLE_RESET_MS + 1);
    await send(
      `why that one?\n${WECHAT_QUOTE_LABELS.en}\nWhich course goes first? The Rust course.`,
    );

    const last = provider.requests.at(-1)!;
    const all = last.messages
      .filter((message) => message.role !== "system")
      .map((message) => text(message.content));
    const before = all.slice(0, -1).join("\n");
    // The first turn left the view; the latest ones stayed word for word.
    expect(
      all.filter((content) => content.includes(filler)).length,
    ).toBeLessThan(6);
    expect(all.some((content) => content.includes("turn 5"))).toBe(true);
    expect(before).toContain("out of view");
    expect(before).toContain("recall");
    // The quote brought its source along.
    const sources = all.find((content) =>
      content.includes("<pine_quote_sources>"),
    );
    expect(sources).toContain(
      "User: Which course goes first? The Rust course.",
    );
  });
});

describe("reports that come in while the Orchestrator works", () => {
  const report = {
    sessionId: "22222222-2222-4222-8222-222222222222",
    projectId: "44444444-4444-4444-8444-444444444444",
    state: "finished" as const,
    reportId: "report-1",
  };
  const words = "<last-reply>The home page is fixed</last-reply>";

  /** The Orchestrator answering, with a message and a report in its queue. */
  async function working() {
    let finish = () => undefined as void;
    const until = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const provider = await mockProvider([
      { text: "Looking", until },
      { text: "Done." },
      { text: "Done." },
    ]);
    const runtime = testRuntime();
    const created = await runtime.createSession(
      await assistantLocation(provider.port),
    );
    const { id } = created.session;
    await runtime.prompt(id, "How is the home page?");
    await vi.waitFor(() => expect(provider.requests).toHaveLength(1));
    await runtime.prompt(id, "And the blog?", "steer");
    await runtime.notifySession(id, report, words);
    const idle = () =>
      (
        liveSession(runtime, id) as unknown as { waitForIdle(): Promise<void> }
      ).waitForIdle();
    /** How often the report is in what the model last read. */
    const heard = () =>
      JSON.stringify(provider.requests.at(-1)?.messages).split(
        "The home page is fixed",
      ).length - 1;
    return { runtime, id, provider, finish, idle, heard };
  }

  it("keeps a report when the user withdraws a waiting message", async () => {
    const { runtime, id, finish, idle, heard } = await working();

    await runtime.dequeueSteering(id, "And the blog?");
    finish();
    await idle();

    expect(heard()).toBe(1);
  });

  it.each(["And the blog?", undefined])(
    "keeps a report when the user sends a waiting message now (%s)",
    async (message) => {
      const { runtime, id, provider, idle, heard } = await working();

      await runtime.sendSteeringNow(id, message);
      await vi.waitFor(() => expect(provider.requests).toHaveLength(2));
      await idle();

      expect(heard()).toBe(1);
    },
  );

  it("takes a report again that a stopped turn never took", async () => {
    const { runtime, id, provider, idle, heard } = await working();
    // What the user wrote stays with them; only the report comes again.
    await runtime.dequeueSteering(id, "And the blog?");

    await runtime.abort(id);
    expect(heard()).toBe(0);
    await runtime.notifySession(id, report, words);
    await vi.waitFor(() => expect(provider.requests).toHaveLength(2));
    await idle();

    expect(heard()).toBe(1);
  });

  it("takes a report once, however often Pine sends it", async () => {
    const { runtime, id, provider, finish, idle, heard } = await working();
    await runtime.notifySession(id, report, words);
    finish();
    await idle();
    await runtime.notifySession(id, report, words);
    await idle();

    expect(heard()).toBe(1);
    expect(provider.requests).toHaveLength(2);
  });
});

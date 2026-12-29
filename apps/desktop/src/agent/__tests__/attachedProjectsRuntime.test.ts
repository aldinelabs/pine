// @vitest-environment node
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  projectAttachment,
  serializeAttachmentMessage,
} from "../../shared/attachments";
import type { AgentFolderGrant } from "../protocol";
import { PineAgentRuntime } from "../runtime";

interface ProviderRequest {
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}

interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** Answers each conversation request with the next tool call, else "OK.". */
async function mockProvider(calls: ToolCall[]) {
  const requests: ProviderRequest[] = [];
  /** Holds back answers while a test sends something in between. */
  const held = { until: Promise.resolve() };
  const server = http.createServer((request, response) => {
    request.setEncoding("utf8");
    let body = "";
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    const answer = async () => {
      const payload = JSON.parse(body) as ProviderRequest;
      const isTurn = payload.tools?.some(
        (tool) => tool.function.name === "read",
      );
      if (isTurn) requests.push(payload);
      const call = isTurn ? calls.shift() : undefined;
      if (isTurn) await held.until;
      response.writeHead(200, { "content-type": "text/event-stream" });
      const choices = [
        {
          delta: call
            ? {
                role: "assistant",
                tool_calls: [
                  {
                    index: 0,
                    id: `call-${requests.length}`,
                    type: "function",
                    function: {
                      name: call.name,
                      arguments: JSON.stringify(call.arguments),
                    },
                  },
                ],
              }
            : { role: "assistant", content: "OK." },
          finish_reason: null,
        },
        { delta: {}, finish_reason: call ? "tool_calls" : "stop" },
      ];
      for (const choice of choices)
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
    };
    request.on("end", () => void answer());
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(
    () => new Promise<void>((resolve) => server.close(() => resolve())),
  );
  return {
    port: (server.address() as AddressInfo).port,
    requests,
    calls,
    held,
  };
}

async function setUp(access: AgentFolderGrant["access"] = "read-write") {
  const provider = await mockProvider([]);
  const root = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "pine-attached-runtime-")),
  );
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const other = path.join(root, "other");
  const location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "own"),
    folders: [{ access: "read-write" as const, path: path.join(root, "own") }],
    sessionsRoot: path.join(root, "data", "sessions"),
    projectName: "Own",
  };
  for (const directory of [location.agentDir, location.cwd, other])
    await mkdir(directory, { recursive: true });
  await writeFile(
    path.join(location.agentDir, "models.json"),
    JSON.stringify({
      providers: {
        verify: {
          api: "openai-completions",
          apiKey: "verify-key",
          baseUrl: `http://127.0.0.1:${provider.port}/v1`,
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
  const shared: AgentFolderGrant[] = [{ access, path: other }];
  const start = () => {
    const runtime: PineAgentRuntime = new PineAgentRuntime({
      emit: (event) => {
        if (event.type !== "host-request") return;
        runtime.resolveHostRequest(
          event.requestId,
          event.request.kind === "attached-projects"
            ? {
                ok: true,
                response: {
                  kind: "attached-projects",
                  projects: event.request.projectIds.map((id) => ({
                    id,
                    name: "Other",
                    folders: shared,
                  })),
                },
              }
            : { ok: false, error: "Not known." },
        );
      },
    });
    cleanups.push(async () => {
      await runtime.dispose();
    });
    return runtime;
  };
  const attach = (prompt: string) =>
    serializeAttachmentMessage(
      [
        projectAttachment({
          id: PROJECT_ID,
          name: "Other",
          updatedAt: "2026-12-29T00:00:00.000Z",
          folders: [
            { id: "f", name: "other", access, path: other, isAvailable: true },
          ],
        }),
      ],
      prompt,
    );
  return { provider, location, other, shared, start, attach };
}

interface LiveSession {
  attachedProjectFolders: AgentFolderGrant[];
  session: {
    prompt(
      text: string,
      options?: { streamingBehavior: "steer" },
    ): Promise<void>;
    sessionFile: string;
    sessionManager: {
      getBranch(): { id: string; type: string; message?: { role: string } }[];
    };
  };
}

function liveSession(runtime: PineAgentRuntime, id: string): LiveSession {
  return (
    runtime as unknown as { liveSessions: Map<string, LiveSession> }
  ).liveSessions.get(id)!;
}

const textOf = (content: unknown) =>
  typeof content === "string" ? content : JSON.stringify(content);

describe("a project attached to a conversation", () => {
  it("lets the agent write in it and keeps the cached prefix", async () => {
    const { provider, location, other, start, attach } = await setUp();
    const runtime = start();
    const { session } = await runtime.createSession(location);
    const live = liveSession(runtime, session.id);
    await live.session.prompt("hi");

    const file = path.join(other, "note.txt");
    provider.calls.push({
      name: "write",
      arguments: { path: file, content: "from here" },
    });
    await live.session.prompt(attach("Write a note there."));

    await expect(readFile(file, "utf8")).resolves.toBe("from here");
    const [first, second] = provider.requests;
    expect(JSON.stringify(second.tools)).toBe(JSON.stringify(first.tools));
    expect(second.messages.slice(0, first.messages.length)).toEqual(
      first.messages,
    );
    const notice = second.messages
      .slice(first.messages.length)
      .map(({ content }) => textOf(content))
      .find((content) => content.includes("<attached_projects>"));
    expect(notice).toContain(other);
  });

  it.runIf(process.platform === "darwin" && !process.env.CODEX_SANDBOX)(
    "lets the ordinary shell write there, but not in a read-only folder",
    async () => {
      for (const access of ["read-write", "read-only"] as const) {
        const { provider, location, other, start, attach } =
          await setUp(access);
        await writeFile(path.join(other, "in.txt"), "readable");
        const runtime = start();
        const { session } = await runtime.createSession(location);
        provider.calls.push({
          name: "bash",
          arguments: {
            description: "Read and write in the attached project",
            command: `cat '${other}/in.txt'; echo done > '${other}/out.txt'`,
          },
        });
        const live = liveSession(runtime, session.id);
        await live.session.prompt(attach("Run it."));

        expect(textOf(provider.requests.at(-1)?.messages)).toContain(
          "readable",
        );
        const written = await readFile(path.join(other, "out.txt"), "utf8")
          .then(() => true)
          .catch(() => false);
        expect(written).toBe(access === "read-write");
      }
    },
    30_000,
  );

  it("follows the project's settings as they change", async () => {
    const { provider, location, other, shared, start, attach } = await setUp();
    const runtime = start();
    const { session } = await runtime.createSession(location);
    const live = liveSession(runtime, session.id);
    await live.session.prompt(attach("hi"));
    expect(live.attachedProjectFolders).toEqual([
      { access: "read-write", path: other },
    ]);

    shared.splice(0, 1, { access: "read-only", path: other });
    await live.session.prompt("again");
    expect(live.attachedProjectFolders).toEqual([
      { access: "read-only", path: other },
    ]);
    expect(textOf(provider.requests.at(-1)?.messages)).toContain("(read-only)");
  });

  it("shares it at once when attached while the agent works", async () => {
    const { provider, location, other, start, attach } = await setUp();
    const runtime = start();
    const { session } = await runtime.createSession(location);
    const live = liveSession(runtime, session.id);
    const file = path.join(other, "steered.txt");
    provider.calls.push(
      {
        name: "write",
        arguments: { path: path.join(location.cwd, "own.txt"), content: "a" },
      },
      { name: "write", arguments: { path: file, content: "b" } },
    );
    let release = () => {};
    provider.held.until = new Promise<void>((resolve) => {
      release = resolve;
    });
    const run = live.session.prompt("Start.");
    await vi.waitFor(() => expect(provider.requests).toHaveLength(1));
    await live.session.prompt(attach("Also there."), {
      streamingBehavior: "steer",
    });
    release();
    await run;

    await expect(readFile(file, "utf8")).resolves.toBe("b");
  });

  it("still shares it after the conversation is opened again", async () => {
    const { location, other, start, attach } = await setUp();
    const before = start();
    const created = await before.createSession(location);
    await liveSession(before, created.session.id).session.prompt(attach("hi"));
    const { sessionFile } = liveSession(before, created.session.id).session;
    await before.dispose();

    const after = start();
    const opened = await after.openSession(location, sessionFile);
    const live = liveSession(after, opened.session.id);
    await live.session.prompt("go on");
    expect(live.attachedProjectFolders).toEqual([
      { access: "read-write", path: other },
    ]);
  });

  it("stops sharing it once its message is deleted", async () => {
    const { location, start, attach } = await setUp();
    const runtime = start();
    const { session } = await runtime.createSession(location);
    const live = liveSession(runtime, session.id);
    await live.session.prompt("hi");
    await live.session.prompt(attach("Use this."));
    expect(live.attachedProjectFolders).toHaveLength(1);

    const target = live.session.sessionManager
      .getBranch()
      .filter((entry) => entry.message?.role === "user")
      .at(-1)!;
    runtime.deleteTurn(session.id, {
      messageId: target.id,
      userMessagesAfter: 0,
    });
    await live.session.prompt("again");
    expect(live.attachedProjectFolders).toEqual([]);
  });
});

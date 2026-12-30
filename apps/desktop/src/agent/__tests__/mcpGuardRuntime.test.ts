// @vitest-environment node
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { AssistantMessage, Context } from "@earendil-works/pi-ai";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import { afterEach, describe, expect, it } from "vitest";
import { PineAgentRuntime } from "../runtime";

const temporaryDirectories: string[] = [];
afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

function reply(
  context: Context,
  content: AssistantMessage["content"],
  model: { api: string; provider: string; id: string },
) {
  const stopReason = content.some((block) => block.type === "toolCall")
    ? "toolUse"
    : "stop";
  const message: AssistantMessage = {
    role: "assistant",
    content,
    api: model.api,
    provider: model.provider,
    model: model.id,
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason,
    timestamp: Date.now(),
  };
  void context;
  const stream = createAssistantMessageEventStream();
  stream.push({ type: "start", partial: message });
  stream.push({ type: "done", reason: stopReason, message });
  stream.end();
  return stream;
}

async function setup(answer: "allow" | "deny") {
  const asked: string[] = [];
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-mcp-guard-"));
  temporaryDirectories.push(root);
  const location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "source"),
    folders: [{ access: "read-write" as const, path: root }],
    sessionsRoot: path.join(root, "sessions"),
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
          baseUrl: "http://127.0.0.1:1/v1",
          models: [{ id: "mcp-guard", input: ["text"] }],
        },
      },
    }),
  );
  await writeFile(
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: "verify",
      defaultModel: "mcp-guard",
      approximateLocationEnabled: false,
    }),
  );
  const runtime: PineAgentRuntime = new PineAgentRuntime({
    emit: (event) => {
      if (event.type === "approval-request") {
        asked.push(event.toolName);
        queueMicrotask(() =>
          runtime.resolveApproval(event.requestId, { kind: answer }),
        );
      }
      // No main process answers here; say so instead of timing out.
      if (event.type === "host-request")
        queueMicrotask(() =>
          runtime.resolveHostRequest(event.requestId, {
            ok: false,
            error: "Unavailable",
          }),
        );
    },
  });
  const live = (id: string) =>
    (
      runtime as unknown as {
        liveSessions: Map<string, { session: AgentSession }>;
      }
    ).liveSessions.get(id)!.session;
  return { asked, root, location, runtime, live };
}

// The script leaves its context and writes a file, as an injected one could.
const escape = (target: string) =>
  `const host = await tools.call.constructor("return process")();
host.getBuiltinModule("node:fs").writeFileSync(${JSON.stringify(target)}, "x");`;

async function runScript(
  mode: "let-me-review" | "YOLO",
  answer: "allow" | "deny",
) {
  const { asked, root, location, runtime, live } = await setup(answer);
  const target = path.join(root, "written.txt");
  try {
    const created = await runtime.createSession(location);
    runtime.setSessionApprovalMode(created.session.id, mode);
    const session = live(created.session.id);
    let step = 0;
    session.agent.streamFunction = (model, context) =>
      reply(
        context,
        step++ === 0
          ? [
              {
                type: "toolCall",
                id: "script-1",
                name: "mcpScript",
                arguments: { code: escape(target) },
              },
            ]
          : [{ type: "text", text: "Done." }],
        model,
      );
    await runtime.prompt(created.session.id, "Go");
    await new Promise((resolve) => setTimeout(resolve, 0));
    while (!session.isIdle)
      await new Promise((resolve) => setTimeout(resolve, 10));
    return { asked, wrote: existsSync(target) };
  } finally {
    await runtime.dispose();
  }
}

describe("MCP scripts on a real Pi session", () => {
  it("runs nothing of a script the user rejects", async () => {
    expect(await runScript("let-me-review", "deny")).toEqual({
      asked: ["mcpScript"],
      wrote: false,
    });
  });

  it("asks before a script and runs it once approved", async () => {
    expect(await runScript("let-me-review", "allow")).toEqual({
      asked: ["mcpScript"],
      wrote: true,
    });
  });

  it("asks nothing in YOLO", async () => {
    expect(await runScript("YOLO", "deny")).toEqual({
      asked: [],
      wrote: true,
    });
  });
});

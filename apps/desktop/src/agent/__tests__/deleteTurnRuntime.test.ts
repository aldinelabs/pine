import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { AssistantMessage, Context } from "@earendil-works/pi-ai";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import { afterEach, describe, expect, it } from "vitest";
import type { PineAgentEvent } from "../../shared/agent";
import { PineAgentRuntime } from "../runtime";

const temporaryDirectories: string[] = [];
afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

const COST = 0.25;

function reply(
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
      input: 900,
      output: 100,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 1_000,
      cost: {
        input: COST,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        total: COST,
      },
    },
    stopReason,
    timestamp: Date.now(),
  };
  const stream = createAssistantMessageEventStream();
  stream.push({ type: "start", partial: message });
  stream.push({ type: "done", reason: stopReason, message });
  stream.end();
  return stream;
}

/** A session whose model answers each question with `Answer to <question>`. */
async function setup() {
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-delete-turn-"));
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
          models: [{ id: "delete-turn", input: ["text"] }],
        },
      },
    }),
  );
  await writeFile(
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: "verify",
      defaultModel: "delete-turn",
      approximateLocationEnabled: false,
    }),
  );
  const events: PineAgentEvent[] = [];
  const runtime: PineAgentRuntime = new PineAgentRuntime({
    emit: (event) => {
      events.push(event as PineAgentEvent);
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
  const contexts: Context[] = [];
  const answer = (session: AgentSession) => {
    session.agent.streamFunction = (model, context) => {
      contexts.push(structuredClone(context));
      const last = context.messages.at(-1)!;
      if (last.role === "toolResult")
        return reply([{ type: "text", text: "Tool work finished." }], model);
      const question = JSON.stringify(
        context.messages.filter(({ role }) => role === "user").at(-1)!.content,
      );
      return question.includes("with a tool")
        ? reply(
            [
              {
                type: "toolCall",
                id: "call_1",
                name: "todo",
                arguments: {
                  action: "create",
                  tasks: ["Secret task", "Other task"].map((subject) => ({
                    subject,
                    dependsOn: [],
                  })),
                },
              },
            ],
            model,
          )
        : reply([{ type: "text", text: "Plain answer." }], model);
    };
  };
  const { session } = await runtime.createSession(location);
  const pi = live(session.id);
  pi.setSessionName("Delete turn test");
  answer(pi);
  return { answer, contexts, events, live, location, pi, runtime, session };
}

const userIds = (session: AgentSession) =>
  session.sessionManager
    .getBranch()
    .flatMap((entry) =>
      entry.type === "message" && entry.message.role === "user"
        ? [entry.id]
        : [],
    );

describe("deleting a turn from a real Pi session", () => {
  it("takes the turn out of the context and the file, and nothing else", async () => {
    const { answer, contexts, live, location, pi, runtime, session } =
      await setup();
    try {
      await pi.prompt("First question");
      await pi.prompt("Second question with a tool");
      await pi.prompt("Third question");
      const beforeSecond = contexts[1].messages.slice(0, -1);
      const costBefore = pi.getSessionStats().cost;
      const [firstId, secondId, thirdId] = userIds(pi);

      const result = runtime.deleteTurn(session.id, {
        messageId: secondId,
        userMessagesAfter: 1,
      });
      expect(userIds(pi)).toEqual([firstId, thirdId]);
      expect(result.session.id).toBe(session.id);
      expect(pi.getSessionStats().cost).toBeCloseTo(costBefore);

      await pi.prompt("Fourth question");
      const context = contexts.at(-1)!;
      const text = JSON.stringify(context.messages);
      expect(text).toContain("Third question");
      expect(text).not.toContain("Second question");
      expect(text).not.toContain("Secret task");
      expect(text).not.toContain("Tool work finished");
      expect(context.messages.map(({ role }) => role)).not.toContain(
        "toolResult",
      );
      // The part before the deleted turn is the very same prefix.
      expect(
        JSON.stringify(context.messages.slice(0, beforeSecond.length)),
      ).toBe(JSON.stringify(beforeSecond));
      expect(JSON.stringify(context.tools)).toBe(
        JSON.stringify(contexts[1].tools),
      );

      const file = pi.sessionManager.getSessionFile()!;
      const saved = await readFile(file, "utf8");
      expect(saved).not.toContain("Second question");
      expect(saved).not.toContain("Secret task");
      expect(saved).toContain("Fourth question");

      const messages = JSON.stringify(pi.messages);
      await runtime.disposeSession(session.id);
      await runtime.openSession(location, file);
      const reopened = live(session.id);
      answer(reopened);
      expect(JSON.stringify(reopened.messages)).toBe(messages);
    } finally {
      await runtime.dispose();
    }
  });

  it("finds a message by the id it was streamed with, after an earlier deletion", async () => {
    const { events, pi, runtime, session } = await setup();
    try {
      await pi.prompt("First question");
      await pi.prompt("Second question");
      await pi.prompt("Third question");
      const streamed = events.flatMap((event) =>
        event.type === "message-end" &&
        (event.message as { role?: string }).role === "user"
          ? [event.messageId]
          : [],
      );
      expect(streamed).toHaveLength(3);
      const [, secondId, thirdId] = userIds(pi);
      // The positions are wrong on purpose: the ids decide.
      runtime.deleteTurn(session.id, {
        messageId: streamed[0],
        userMessagesAfter: 0,
      });
      expect(userIds(pi)).toEqual([secondId, thirdId]);
      runtime.deleteTurn(session.id, {
        messageId: streamed[1],
        userMessagesAfter: 0,
      });
      expect(userIds(pi)).toEqual([thirdId]);
    } finally {
      await runtime.dispose();
    }
  });

  it("starts the task list over without the deleted turn's tasks", async () => {
    const { contexts, pi, runtime, session } = await setup();
    try {
      await pi.prompt("Question with a tool");
      runtime.deleteTurn(session.id, {
        messageId: userIds(pi)[0],
        userMessagesAfter: 0,
      });
      expect(pi.messages.some(({ role }) => role === "user")).toBe(false);
      await pi.prompt("Another one with a tool");
      const result = contexts
        .at(-1)!
        .messages.find(({ role }) => role === "toolResult")!;
      expect(JSON.stringify(result.content)).toContain("#1");
      expect(JSON.stringify(result.content)).not.toContain("#3");
    } finally {
      await runtime.dispose();
    }
  });

  it("refuses while the agent is working", async () => {
    const { pi, runtime, session } = await setup();
    try {
      await pi.prompt("First question");
      const target = { messageId: userIds(pi)[0], userMessagesAfter: 0 };
      const stream = pi.agent.streamFunction;
      let refused: unknown;
      pi.agent.streamFunction = (...args) => {
        try {
          runtime.deleteTurn(session.id, target);
        } catch (error) {
          refused = error;
        }
        return stream(...args);
      };
      await pi.prompt("Second question");
      expect(String(refused)).toContain("Wait");
      expect(userIds(pi)).toHaveLength(2);
    } finally {
      await runtime.dispose();
    }
  });
});

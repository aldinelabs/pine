// @vitest-environment node
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent, PineApprovalMode } from "../../shared/agent";
import type { FolderGrant } from "../../shared/folderAccess";
import type { GateDecision } from "../protocol";
import { PineAgentRuntime } from "../runtime";

interface ProviderRequest {
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}

interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

type ApprovalRequest = Extract<PineAgentEvent, { type: "approval-request" }>;

const cleanups: (() => Promise<void>)[] = [];
const REASON = "The logo files live there.";

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** Answers each conversation request with the next tool call, else "OK.". */
async function mockProvider() {
  const calls: ToolCall[] = [];
  const requests: ProviderRequest[] = [];
  /** Requests that are no turn of the conversation, as a reviewer's is. */
  const others: string[] = [];
  const server = http.createServer((request, response) => {
    request.setEncoding("utf8");
    let body = "";
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    request.on("end", () => {
      const payload = JSON.parse(body) as ProviderRequest;
      const isTurn = payload.tools?.some(
        (tool) => tool.function.name === "read",
      );
      if (isTurn) requests.push(payload);
      else others.push(body);
      const call = isTurn ? calls.shift() : undefined;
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
      response.writeHead(200, { "content-type": "text/event-stream" });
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
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(
    () => new Promise<void>((resolve) => server.close(() => resolve())),
  );
  return {
    port: (server.address() as AddressInfo).port,
    calls,
    others,
    requests,
  };
}

interface LiveSession {
  session: {
    prompt(text: string): Promise<void>;
    sessionFile: string;
  };
}

const textOf = (content: unknown) =>
  typeof content === "string" ? content : JSON.stringify(content);

async function setUp({ temporaryWorkspace = false } = {}) {
  const provider = await mockProvider();
  const root = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "pine-folder-runtime-")),
  );
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
  const logos = path.join(root, "logos");
  const fonts = path.join(root, "fonts");
  const cwd = path.join(root, "own");
  const location = {
    // Its parent is Pine's data, so the folders above lie outside it.
    agentDir: path.join(root, "pine", "agent"),
    cwd,
    folders: [{ access: "read-write" as const, path: cwd }],
    sessionsRoot: path.join(root, "pine", "sessions"),
    projectName: "Own",
    ...(temporaryWorkspace ? { temporaryWorkspace } : {}),
  };
  for (const directory of [location.agentDir, cwd, logos, fonts])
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

  const cards: ApprovalRequest[] = [];
  /** How the user answers the next card. */
  const user: { answer: GateDecision } = { answer: { kind: "allow" } };
  const start = () => {
    const runtime: PineAgentRuntime = new PineAgentRuntime({
      emit: (event) => {
        if (event.type === "host-request")
          runtime.resolveHostRequest(event.requestId, {
            ok: false,
            error: "Not known.",
          });
        if (event.type !== "approval-request") return;
        cards.push(event);
        setImmediate(() =>
          runtime.resolveApproval(event.requestId, user.answer),
        );
      },
    });
    cleanups.push(async () => {
      await runtime.dispose();
    });
    return runtime;
  };
  const live = (runtime: PineAgentRuntime, id: string) =>
    (
      runtime as unknown as { liveSessions: Map<string, LiveSession> }
    ).liveSessions.get(id)!.session;

  const runtime = start();
  const { session } = await runtime.createSession(location);
  /** One turn that makes these calls; returns what the last one answered. */
  const run = async (
    calls: ToolCall[],
    on = live(runtime, session.id),
  ): Promise<string> => {
    provider.calls.push(...calls);
    await on.prompt("Go on.");
    const results = provider.requests
      .at(-1)!
      .messages.filter(({ role }) => role === "tool");
    return results.length > 0 ? textOf(results.at(-1)!.content) : "";
  };
  return {
    cards,
    fonts,
    id: session.id,
    live,
    location,
    logos,
    provider,
    root,
    run,
    runtime,
    start,
    user,
  };
}

const ask = (...folders: FolderGrant[]): ToolCall => ({
  name: "request_folder_access",
  arguments: { reason: REASON, folders },
});
const write = (file: string): ToolCall => ({
  name: "write",
  arguments: { path: file, content: "from here" },
});
const content = (file: string) => readFile(file, "utf8").catch(() => undefined);

describe("asking for folders", () => {
  it.each(["let-me-review", "auto-approve"] as PineApprovalMode[])(
    "always leaves it to the user in %s",
    async (mode) => {
      const { cards, id, logos, provider, run, runtime } = await setUp();
      runtime.setSessionApprovalMode(id, mode);
      const file = path.join(logos, "a.txt");
      const answer = await run([
        ask({ path: logos, access: "read-write" }),
        write(file),
      ]);

      // Let Me Review asks before each write, as in the project itself.
      expect(cards.map(({ toolName }) => toolName)).toEqual(
        mode === "let-me-review"
          ? ["request_folder_access", "write"]
          : ["request_folder_access"],
      );
      expect(cards[0]).toMatchObject({
        toolName: "request_folder_access",
        trigger: "pre-execution",
        input: { description: REASON },
        folderAccess: {
          folders: [{ path: logos, access: "read-write" }],
          canAddToProject: true,
        },
      });
      expect(answer).not.toContain("declined");
      expect(await content(file)).toBe("from here");
      // Neither the request nor the write went to the reviewer.
      expect(provider.others.filter((body) => body.includes(logos))).toEqual(
        [],
      );
    },
  );

  it.each([
    ["YOLO", "already accessible"],
    ["autonomous", "call by call"],
  ] as [PineApprovalMode, string][])(
    "shows nothing in %s and grants nothing",
    async (mode, expected) => {
      const { cards, id, logos, run, runtime } = await setUp();
      runtime.setSessionApprovalMode(id, mode);
      const answer = await run([ask({ path: logos, access: "read-write" })]);

      expect(cards).toEqual([]);
      expect(answer).toContain(expected);
      runtime.setSessionApprovalMode(id, "let-me-review");
      expect(await run([ask({ path: logos, access: "read-only" })])).toContain(
        "opened these folders",
      );
      expect(cards).toHaveLength(1);
    },
  );

  it("keeps the cached prefix through every mode, a grant and its end", async () => {
    const { id, logos, provider, run, runtime } = await setUp();
    await run([ask({ path: logos, access: "read-only" })]);
    for (const mode of [
      "auto-approve",
      "autonomous",
      "YOLO",
      "let-me-review",
    ] as PineApprovalMode[]) {
      runtime.setSessionApprovalMode(id, mode);
      await run([]);
    }
    runtime.revokeFolderAccess(id, logos);
    await run([]);

    const { requests } = provider;
    for (const [index, request] of requests.entries()) {
      expect(JSON.stringify(request.tools)).toBe(
        JSON.stringify(requests[0].tools),
      );
      if (index === 0) continue;
      const before = requests[index - 1].messages;
      expect(request.messages.slice(0, before.length)).toEqual(before);
    }
    expect(textOf(requests[2].messages)).toContain("<granted_folders>");
  });

  it("offers no project in a conversation without one", async () => {
    const { cards, logos, run } = await setUp({ temporaryWorkspace: true });
    const file = path.join(logos, "a.txt");
    await run([ask({ path: logos, access: "read-write" }), write(file)]);
    expect(cards[0].folderAccess?.canAddToProject).toBe(false);
    expect(await content(file)).toBe("from here");
  });

  it("opens only what the user left, with the access they chose", async () => {
    const { cards, fonts, id, logos, run, runtime, user } = await setUp();
    user.answer = {
      kind: "allow",
      folderAccess: { folders: [{ path: logos, access: "read-only" }] },
    };
    const answer = await run([
      ask(
        { path: logos, access: "read-write" },
        { path: fonts, access: "read-only" },
      ),
    ]);
    expect(answer).toContain("did not allow this access");
    await writeFile(path.join(logos, "in.txt"), "readable");
    expect(
      await run([
        { name: "read", arguments: { path: path.join(logos, "in.txt") } },
      ]),
    ).toContain("readable");
    expect(cards).toHaveLength(1);

    user.answer = { kind: "deny" };
    await run([write(path.join(logos, "b.txt"))]);
    expect(await content(path.join(logos, "b.txt"))).toBeUndefined();
    expect(runtime.revokeFolderAccess(id, logos).session).not.toHaveProperty(
      "folderGrants",
    );
  });

  it("does not ask again after a refusal, whole or in part", async () => {
    const { cards, fonts, logos, run, user } = await setUp();
    user.answer = { kind: "deny" };
    expect(await run([ask({ path: logos, access: "read-only" })])).toContain(
      "declined",
    );
    user.answer = {
      kind: "allow",
      folderAccess: { folders: [{ path: fonts, access: "read-only" }] },
    };
    await run([ask({ path: fonts, access: "read-write" })]);
    expect(cards).toHaveLength(2);

    for (const folder of [
      { path: logos, access: "read-only" },
      { path: fonts, access: "read-write" },
    ] as FolderGrant[])
      expect(await run([ask(folder)])).toContain("already declined");
    expect(cards).toHaveLength(2);
  });

  it("never asks for a protected place, also through a link or ..", async () => {
    const { cards, location, root, run } = await setUp();
    const data = path.dirname(location.agentDir);
    const link = path.join(location.cwd, "link");
    await symlink(data, link);
    for (const requested of [
      path.parse(root).root,
      os.homedir(),
      "~",
      data,
      link,
      `${location.cwd}/../pine/agent`,
      root,
    ])
      expect(
        await run([ask({ path: requested, access: "read-only" })]),
      ).toContain("cannot be requested");
    expect(cards).toEqual([]);
  });

  it("holds after Pine restarts, until the user takes it back", async () => {
    const { cards, id, live, location, logos, run, runtime, start, user } =
      await setUp();
    await run([ask({ path: logos, access: "read-write" })]);
    const { sessionFile } = live(runtime, id);
    await runtime.dispose();

    const later = start();
    const { session } = await later.openSession(location, sessionFile);
    expect(session.folderGrants).toEqual([
      { path: logos, access: "read-write" },
    ]);
    const reopened = live(later, session.id);
    await run([write(path.join(logos, "a.txt"))], reopened);
    expect(await content(path.join(logos, "a.txt"))).toBe("from here");
    expect(cards).toHaveLength(1);

    user.answer = { kind: "deny" };
    later.revokeFolderAccess(session.id, logos);
    await run([write(path.join(logos, "b.txt"))], reopened);
    expect(await content(path.join(logos, "b.txt"))).toBeUndefined();
    expect(
      await run([ask({ path: logos, access: "read-write" })], reopened),
    ).toContain("already declined");
    await later.dispose();

    const last = start();
    const again = await last.openSession(location, sessionFile);
    expect(again.session.folderGrants).toBeUndefined();
  });

  it("closes a folder between two calls of the same reply", async () => {
    const { cards, id, logos, provider, run, runtime, user } = await setUp();
    await run([ask({ path: logos, access: "read-write" })]);
    user.answer = { kind: "deny" };
    const first = path.join(logos, "a.txt");
    const second = path.join(logos, "b.txt");
    const shift = provider.calls.shift.bind(provider.calls);
    vi.spyOn(provider.calls, "shift").mockImplementation(() => {
      if (provider.calls.length === 1) runtime.revokeFolderAccess(id, logos);
      return shift();
    });
    await run([write(first), write(second)]);
    expect(await content(first)).toBe("from here");
    expect(await content(second)).toBeUndefined();
    expect(cards.slice(1).every((card) => !card.folderAccess)).toBe(true);
  });

  it.runIf(process.platform === "darwin" && !process.env.CODEX_SANDBOX)(
    "opens the folder to the sandboxed shell, and closes it again",
    async () => {
      const { fonts, id, logos, run, runtime, user } = await setUp();
      await writeFile(path.join(fonts, "in.txt"), "readable");
      await run([
        ask(
          { path: logos, access: "read-write" },
          { path: fonts, access: "read-only" },
        ),
      ]);
      user.answer = { kind: "deny" };
      const bash = (command: string): ToolCall => ({
        name: "bash",
        arguments: { description: "Try the folders", command },
      });
      expect(
        await run([
          bash(
            `cat '${fonts}/in.txt'; echo a > '${logos}/a.txt'; echo b > '${fonts}/b.txt'`,
          ),
        ]),
      ).toContain("readable");
      expect(await content(path.join(logos, "a.txt"))).toBe("a\n");
      expect(await content(path.join(fonts, "b.txt"))).toBeUndefined();

      runtime.revokeFolderAccess(id, logos);
      await run([bash(`echo c > '${logos}/c.txt'`)]);
      expect(await content(path.join(logos, "c.txt"))).toBeUndefined();
    },
    30_000,
  );
});

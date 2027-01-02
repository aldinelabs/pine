// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import {
  chatAnswer,
  FAKE_USAGE,
  octavoError,
  startFakeTessera,
  type FakeTessera,
} from "@pine/tessera-client/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findSessionFiles } from "../../main/sessionMove/sessionPackage";
import type { PineAgentEvent } from "../../shared/agent";
import type { OctavoPlan } from "../octavoPlan";
import { PineAgentRuntime } from "../runtime";
import { signedInAccess } from "./signedInAccess";

// Each test runs the whole agent, which takes seconds on a busy computer.
const PATIENCE_MS = 20_000;
vi.setConfig({ testTimeout: 60_000 });

const STRATEGY = "Pine subscription strategy.";
const ENDED = "The Pine subscription strategy above has ended.";
const cleanups: (() => Promise<unknown>)[] = [];
let tessera: FakeTessera;
/** Chats Octavo has begun and not answered, by conversation. */
let open: Map<string, () => void>;
let holds: boolean;
const begun: string[] = [];
let events: PineAgentEvent[];
let runtime: PineAgentRuntime;
let makeRuntime: () => PineAgentRuntime;
const beginTrial = vi.fn(() => Promise.resolve());
let location: Parameters<PineAgentRuntime["createSession"]>[0];

interface ChatBody {
  model: string;
  messages: { role: string; content: unknown }[];
}
const chats = () =>
  tessera.requests
    .filter(({ path }) => path === "/v1/chat/completions")
    // A title request has just its own tool.
    .filter(({ body }) => (body as { tools: unknown[] }).tools?.length > 1);
const sessionOf = (request: { headers: Record<string, unknown> }) =>
  request.headers["x-octavo-session-id"] as string;
const notices = (request: { body: unknown }) =>
  (request.body as ChatBody).messages
    .map(({ content }) =>
      typeof content === "string"
        ? content
        : (content as { text?: string }[])
            .map((part) => part.text ?? "")
            .join(""),
    )
    .filter(
      (content) => content.startsWith(STRATEGY) || content.startsWith(ENDED),
    );
const strategies = (request: { body: unknown }) =>
  notices(request).filter((content) => content.startsWith(STRATEGY));

/** A service of the user's own, which answers every chat with "OK.". */
async function ownService(): Promise<{ body: unknown }[]> {
  const requests: { body: unknown }[] = [];
  const server = http.createServer((request, response) => {
    request.setEncoding("utf8");
    let text = "";
    request.on("data", (chunk: string) => (text += chunk));
    request.on("end", () => {
      const body = JSON.parse(text) as { tools?: unknown[] };
      if ((body.tools?.length ?? 0) > 1) requests.push({ body });
      response.writeHead(200, { "content-type": "text/event-stream" });
      response.end(chatAnswer("OK.", "own-1").body);
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.unshift(
    () => new Promise<void>((resolve) => server.close(() => resolve())),
  );
  await writeFile(
    path.join(location.agentDir, "models.json"),
    JSON.stringify({
      providers: {
        own: {
          api: "openai-completions",
          apiKey: "test",
          baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
          models: [{ id: "own-1", contextWindow: 100_000 }],
        },
      },
    }),
  );
  return requests;
}

async function begin(parentSessionId?: string): Promise<string> {
  const created = await runtime.createSession({
    ...location,
    ...(parentSessionId ? { parentSessionId } : {}),
  });
  begun.push(created.session.id);
  return created.session.id;
}
async function ended(sessionId: string): Promise<void> {
  await vi.waitFor(
    () =>
      expect(
        events.filter(
          (event) =>
            event.type === "run-state" && event.sessionId === sessionId,
        ),
      ).toContainEqual(expect.objectContaining({ state: "idle" })),
    PATIENCE_MS,
  );
}
const queueOf = (sessionId: string) =>
  events.flatMap((event) =>
    event.type === "run-queue" && event.sessionId === sessionId
      ? [event.waitingFor]
      : [],
  );

beforeEach(async () => {
  tessera = await startFakeTessera();
  open = new Map();
  beginTrial.mockClear();
  holds = false;
  events = [];
  tessera.behavior.octavo = async (request) => {
    if (!holds || request.path !== "/v1/chat/completions") return undefined;
    await new Promise<void>((resolve) => open.set(sessionOf(request), resolve));
    return chatAnswer("Done", "fish-1", 0);
  };
  const access = await signedInAccess(tessera);
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-octavo-plan-"));
  location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "source"),
    folders: [{ access: "read-write" as const, path: root }],
    sessionsRoot: path.join(root, "sessions"),
    projectName: "Thesis",
  };
  await mkdir(location.agentDir, { recursive: true });
  await mkdir(location.cwd, { recursive: true });
  await writeFile(
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: "octavo-account",
      defaultModel: "fish-1",
    }),
  );
  makeRuntime = () =>
    new PineAgentRuntime({
      requestAccessToken: access.accessToken,
      beginTrial,
      emit: (event) => {
        if (event.type !== "host-request") {
          events.push(event as PineAgentEvent);
          return;
        }
        runtime.resolveHostRequest(event.requestId, {
          ok: true,
          response:
            event.request.kind === "live-context"
              ? {
                  kind: "live-context",
                  result: { op: "increment", increment: null },
                }
              : { kind: "approximate-location", location: null },
        });
      },
    });
  runtime = makeRuntime();
  cleanups.push(
    () => rm(root, { recursive: true, force: true, maxRetries: 5 }),
    () => tessera.close(),
    async () => {
      holds = false;
      for (const answer of open.values()) answer();
      for (const id of begun.splice(0)) await runtime.abort(id);
      await runtime.dispose();
    },
  );
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** Signs in without waiting for the usage, as Pine does when it starts. */
const connectOnly = () =>
  runtime.setOctavoAccount({ octavoUrl: tessera.config.octavoUrl });
const readUsage = () =>
  (
    runtime as unknown as {
      octavoAccount: { plan: OctavoPlan };
    }
  ).octavoAccount.plan.refresh();
async function connect() {
  await connectOnly();
  await readUsage();
}

it("begins the trial only for a message to Octavo", async () => {
  await ownService();
  tessera.behavior.usage = {
    ...FAKE_USAGE,
    trial: {
      state: "available",
      plan: "plus",
      days: 7,
      startBy: "2027-02-01T00:00:00.000Z",
    },
  };
  await connect();
  const id = await begin();
  await runtime.selectModel(location.agentDir, "own", "own-1", "off", id);
  await runtime.prompt(id, "Hi");
  await ended(id);
  expect(beginTrial).not.toHaveBeenCalled();

  await runtime.selectModel(
    location.agentDir,
    "octavo-account",
    "fish-1",
    "off",
    id,
  );
  beginTrial.mockImplementationOnce(() => {
    expect(chats()).toHaveLength(0);
    return Promise.resolve();
  });
  events.length = 0;
  await runtime.prompt(id, "Hi");
  await ended(id);
  expect(beginTrial).toHaveBeenCalledOnce();
  expect(chats()).toHaveLength(1);
});

describe("the subscription strategy", () => {
  it("is told once and stays as it was", async () => {
    await connect();
    const id = await begin();
    await runtime.prompt(id, "Hi");
    await ended(id);
    tessera.behavior.usage = { ...FAKE_USAGE, plan: "pro" };
    runtime.setOctavoPlans({
      plans: [{ id: "free", name: "Renamed", paid: false }],
      littleLeftPercent: 100,
    });
    events.length = 0;
    await runtime.prompt(id, "And now?");
    await ended(id);

    const [first, second] = chats();
    expect(strategies(first)).toHaveLength(1);
    expect(strategies(first)[0]).toContain("on Octavo Free");
    expect(strategies(first)[0]).toContain("63% of the weekly allowance");
    expect(strategies(first)[0]).toContain("They run on fish-1 unless");
    expect(strategies(second)).toEqual(strategies(first));
    // The whole first request leads the second one, so the cache holds.
    const messages = (request: { body: unknown }) =>
      (request.body as ChatBody).messages;
    expect(messages(second).slice(0, messages(first).length)).toEqual(
      messages(first),
    );
  });

  it("holds only while the conversation uses the account's models", async () => {
    const own = await ownService();
    await connect();
    const id = await begin();
    const say = async (text: string, provider: string, model: string) => {
      await runtime.selectModel(location.agentDir, provider, model, "off", id);
      events.length = 0;
      await runtime.prompt(id, text);
      await ended(id);
    };
    await say("One", "own", "own-1");
    await say("Two", "octavo-account", "fish-1");
    await say("Three", "own", "own-1");
    await say("Four", "own", "own-1");
    await say("Five", "octavo-account", "fish-1");

    const starts = (request: { body: unknown }) =>
      notices(request).map((text) =>
        text.startsWith(ENDED) ? "ended" : "strategy",
      );
    expect(own.map(starts)).toEqual([
      [],
      ["strategy", "ended"],
      ["strategy", "ended"],
    ]);
    expect(chats().map(starts)).toEqual([
      ["strategy"],
      ["strategy", "ended", "strategy"],
    ]);
  });

  it("does not hold on a test model, which takes nothing from the plan", async () => {
    tessera.behavior.models = [{ id: "fish-1" }, { id: "next", test: true }];
    await connect();
    const id = await begin();
    for (const model of ["next", "fish-1", "next"]) {
      await runtime.selectModel(
        location.agentDir,
        "octavo-account",
        model,
        "off",
        id,
      );
      events.length = 0;
      await runtime.prompt(id, "Hi");
      await ended(id);
    }
    expect(
      chats().map((request) =>
        notices(request).map((text) =>
          text.startsWith(ENDED) ? "ended" : "strategy",
        ),
      ),
    ).toEqual([[], ["strategy"], ["strategy", "ended"]]);
  });

  it.each(["slow", "failing"])(
    "never holds the first message up while the usage is %s, and follows with a later one",
    async (usage) => {
      let answer = () => {};
      const held = new Promise<void>((resolve) => (answer = resolve));
      let isAway = true;
      tessera.behavior.octavo = async ({ path }) => {
        if (path !== "/v1/usage" || !isAway) return undefined;
        if (usage === "failing") return octavoError(500, "unavailable");
        await held;
        return undefined;
      };
      await connectOnly();
      const id = await begin();
      // The usage does not come before this has ended.
      await runtime.prompt(id, "Hi");
      await ended(id);
      expect(strategies(chats()[0])).toEqual([]);

      isAway = false;
      answer();
      if (usage === "slow") await readUsage();
      // What a window of Pine reads reaches the agent as well.
      else runtime.setOctavoUsage(FAKE_USAGE);
      events.length = 0;
      await runtime.prompt(id, "And now?");
      await ended(id);
      const [first, second] = chats().map(
        ({ body }) => (body as ChatBody).messages,
      );
      expect(strategies(chats()[1])).toHaveLength(1);
      // It comes after all that was sent before, so the cache holds.
      expect(second.slice(0, first.length)).toEqual(first);
    },
  );

  it("is left out where the plan cannot be read, and for sub-sessions", async () => {
    await connect();
    const sub = await begin("9b2e4f0c-0000-4000-8000-000000000000");
    await runtime.prompt(sub, "Hi");
    await ended(sub);
    tessera.behavior.usage = {};
    await connect();
    const id = await begin();
    await runtime.prompt(id, "Hi");
    await ended(id);
    expect(chats()).toHaveLength(2);
    expect(chats().flatMap(strategies)).toEqual([]);
  });
});

describe("the plan's limits", () => {
  it("runs one sub-session after the other on Free", async () => {
    await connect();
    const parent = await begin();
    const [first, second, third] = [
      await begin(parent),
      await begin(parent),
      await begin(parent),
    ];
    holds = true;
    await runtime.prompt(first, "One");
    await vi.waitFor(
      () => expect([...open.keys()]).toEqual([first]),
      PATIENCE_MS,
    );
    await runtime.prompt(second, "Two");
    await vi.waitFor(
      () => expect(queueOf(second)).toEqual(["sub-sessions"]),
      PATIENCE_MS,
    );
    await runtime.prompt(third, "Three");
    await vi.waitFor(
      () => expect(queueOf(third)).toEqual(["sub-sessions"]),
      PATIENCE_MS,
    );

    // A conversation that is no sub-session does not wait for them.
    await runtime.prompt(parent, "Meanwhile");
    await vi.waitFor(
      () => expect([...open.keys()]).toEqual([first, parent]),
      PATIENCE_MS,
    );

    // Stopping one that waits gives its turn up.
    await runtime.abort(second);
    await ended(second);
    expect(open.has(third)).toBe(false);
    open.get(first)?.();
    await vi.waitFor(() => expect(open.has(third)).toBe(true), PATIENCE_MS);
    expect(queueOf(third)).toEqual(["sub-sessions", null]);
    expect(open.has(second)).toBe(false);
  });

  it("follows the numbers Octavo states", async () => {
    tessera.behavior.usage = {
      ...FAKE_USAGE,
      limits: { parallelRequests: 1, subSessions: 2 },
    };
    await connect();
    const [first, second] = [await begin(), await begin()];
    holds = true;
    await runtime.prompt(first, "One");
    await vi.waitFor(() => expect(open.has(first)).toBe(true), PATIENCE_MS);
    await runtime.prompt(second, "Two");
    await vi.waitFor(
      () => expect(queueOf(second)).toEqual(["requests"]),
      PATIENCE_MS,
    );
    expect(open.has(second)).toBe(false);
    open.get(first)?.();
    await vi.waitFor(() => expect(open.has(second)).toBe(true), PATIENCE_MS);
  });

  it("goes on asking while another computer uses the plan up", async () => {
    let refused = 0;
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions" && ++refused <= 4
        ? octavoError(429, "rate_limited", {}, { "Retry-After": "0.05" })
        : undefined;
    await connect();
    const id = await begin();
    await runtime.prompt(id, "Hi");
    await ended(id);
    expect(refused).toBeGreaterThan(4);
    expect(queueOf(id)).toEqual(["requests", null]);
    expect(events.some(({ type }) => type === "session-error")).toBe(false);
  });

  it("still knows when the cache runs out after a restart", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions"
        ? chatAnswer("Done", "fish-1", 0.01, 3_600)
        : undefined;
    await connect();
    const { session } = await runtime.createSession(location);
    const startedAt = Date.now();
    await runtime.prompt(session.id, "Hi");
    await ended(session.id);
    const promptCache = events
      .flatMap((event) =>
        event.type === "context-usage" ? [event.promptCache] : [],
      )
      .at(-1);
    expect(promptCache).toMatchObject({
      providerId: "octavo-account",
      modelId: "fish-1",
    });
    const { expiresAt } = promptCache as { expiresAt: number };
    expect(expiresAt).toBeGreaterThanOrEqual(startedAt + 3_600_000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + 3_600_000);

    const files = await readdir(location.sessionsRoot, { recursive: true });
    const file = files.find((name) => name.endsWith(".jsonl"));
    await runtime.dispose();
    const { accessToken } = await signedInAccess(tessera);
    const restarted = new PineAgentRuntime({
      requestAccessToken: accessToken,
      emit: () => undefined,
    });
    cleanups.push(() => restarted.dispose());
    await restarted.setOctavoAccount({ octavoUrl: tessera.config.octavoUrl });
    const reopened = await restarted.openSession(
      location,
      path.join(location.sessionsRoot, file!),
    );
    expect(reopened.contextUsage?.promptCache).toEqual(promptCache);
  });
});

describe("a conversation on a model that the plan lacks", () => {
  it("waits for a choice, and goes on with it once the plan has it", async () => {
    const both = [{ id: "fish-1" }, { id: "fast" }];
    tessera.behavior.models = both;
    await connect();
    const id = await begin();
    await runtime.selectModel(
      location.agentDir,
      "octavo-account",
      "fast",
      "off",
      id,
    );
    await runtime.prompt(id, "Hi");
    await ended(id);
    await runtime.dispose();
    begun.length = 0;

    // Now for a larger plan: the account's own list leaves it out.
    tessera.behavior.models = [{ id: "fish-1" }];
    runtime = makeRuntime();
    cleanups.push(() => runtime.dispose());
    await connect();
    runtime.setOctavoPlans({
      plans: [],
      littleLeftPercent: 15,
      models: [{ id: "fast", minPlan: "pro" }],
    });
    // The list on disk still has the model until it is read again.
    await runtime.refreshModelCatalog(location.agentDir);
    const files = await findSessionFiles(location.sessionsRoot, new Set([id]));
    const opened = await runtime.openSession(location, files.get(id)!);
    expect(opened.session.modelSelection).toMatchObject({ modelId: "fast" });
    await expect(runtime.prompt(id, "And?")).rejects.toThrow(
      "The smallest plan with it: pro.",
    );

    tessera.behavior.models = both;
    await runtime.refreshModelCatalog(location.agentDir);
    events.length = 0;
    await runtime.prompt(id, "Again");
    await ended(id);
    expect((chats().at(-1)!.body as ChatBody).model).toBe("fast");
  });
});

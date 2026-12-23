// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { chatAnswer } from "@pine/tessera-client/testing";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../shared/agent";
import { PineAgentRuntime } from "../runtime";

const cleanups: (() => Promise<unknown>)[] = [];
let events: PineAgentEvent[];
let location: Parameters<PineAgentRuntime["createSession"]>[0];
let baseUrl: string;

function start(): PineAgentRuntime {
  const runtime: PineAgentRuntime = new PineAgentRuntime({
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
  cleanups.push(() => runtime.dispose());
  return runtime;
}
const provide = (...providers: string[]) =>
  writeFile(
    path.join(location.agentDir, "models.json"),
    JSON.stringify({
      providers: Object.fromEntries(
        providers.map((id) => [
          id,
          {
            api: "openai-completions",
            apiKey: "test",
            baseUrl,
            models: [{ id: `${id}-1`, contextWindow: 100_000 }],
          },
        ]),
      ),
    }),
  );
async function say(runtime: PineAgentRuntime, id: string, text: string) {
  events.length = 0;
  await runtime.prompt(id, text);
  await vi.waitFor(() =>
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "run-state",
        sessionId: id,
        state: "idle",
      }),
    ),
  );
}

beforeEach(async () => {
  events = [];
  const server = http.createServer((request, response) => {
    request.resume();
    request.on("end", () => {
      response.writeHead(200, { "content-type": "text/event-stream" });
      response.end(chatAnswer("OK.", "own-1").body);
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-octavo-key-"));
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
    JSON.stringify({ defaultProvider: "octavo", defaultModel: "octavo-1" }),
  );
  cleanups.push(
    () => rm(root, { recursive: true, force: true, maxRetries: 5 }),
    () => new Promise<void>((resolve) => server.close(() => resolve())),
  );
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** A conversation held on a model of the key, before the update. */
async function heldOnKey(): Promise<{ id: string; file: string }> {
  await provide("octavo");
  const before = start();
  const { session, sessionFile } = await before.createSession(location);
  await say(before, session.id, "Hi");
  await before.dispose();
  const file = sessionFile!;
  expect(await readFile(file, "utf8")).toContain('"provider":"octavo"');
  await writeFile(
    path.join(location.agentDir, "auth.json"),
    JSON.stringify({ octavo: { type: "api_key", key: "sk-test" } }),
  );
  return { id: session.id, file };
}

it("opens a conversation held on the old key and goes on with another model", async () => {
  const { id, file } = await heldOnKey();
  await provide("own");
  const after = start();
  const opened = await after.openSession(location, file);
  expect(opened.session.id).toBe(id);
  await say(after, id, "And now?");
  const lines = (await readFile(file, "utf8")).trim().split("\n");
  const replies = lines
    .map(
      (line) =>
        JSON.parse(line) as { message?: { role: string; provider?: string } },
    )
    .filter(({ message }) => message?.role === "assistant");
  expect(replies.map(({ message }) => message?.provider)).toEqual([
    "octavo",
    "own",
  ]);
});

it("opens it also while no other model is connected", async () => {
  const { id, file } = await heldOnKey();
  await provide();
  const opened = await start().openSession(location, file);
  expect(opened.session.id).toBe(id);
});

// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import { READ_MEDIA_TOOL_NAME } from "../../media/native-media";
import { PineAgentRuntime } from "../../runtime";

const cleanups: (() => Promise<unknown>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/**
 * GPT-6.3 Astra behind a local Responses API whose every answer calls
 * `read_media` on `file`. Uploads to its Files API never finish.
 */
async function setup(file: string) {
  const uploads: string[] = [];
  const server: Server = createServer((request, response) => {
    request.resume();
    if (request.url?.endsWith("/files")) {
      uploads.push(request.url);
      return;
    }
    const item = {
      type: "function_call",
      id: "fc_1",
      call_id: "call_1",
      name: READ_MEDIA_TOOL_NAME,
      arguments: JSON.stringify({ path: file }),
      status: "completed",
    };
    response.writeHead(200, { "content-type": "text/event-stream" });
    for (const event of [
      { type: "response.created", response: { id: "resp_1" } },
      {
        type: "response.output_item.added",
        output_index: 0,
        item: { ...item, arguments: "" },
      },
      { type: "response.output_item.done", output_index: 0, item },
      {
        type: "response.completed",
        response: {
          id: "resp_1",
          status: "completed",
          output: [item],
          usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        },
      },
    ])
      response.write(
        `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
      );
    response.end();
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  const { port } = server.address() as AddressInfo;

  const root = await mkdtemp(path.join(os.tmpdir(), "pine-media-stop-"));
  cleanups.push(() =>
    rm(root, { recursive: true, force: true, maxRetries: 5 }),
  );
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
  await writeFile(path.join(location.cwd, file), "media bytes");
  await writeFile(
    path.join(location.agentDir, "models.json"),
    JSON.stringify({
      providers: {
        openai: {
          apiKey: "test-key",
          baseUrl: `http://127.0.0.1:${port}/v1`,
        },
      },
    }),
  );
  await writeFile(
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: "openai",
      defaultModel: "gpt-6.3-astra",
      retry: { enabled: false },
    }),
  );

  const events: PineAgentEvent[] = [];
  const runtime = new PineAgentRuntime({
    // Main never answers, like a decoder that is still working.
    emit: (event) => void events.push(event as PineAgentEvent),
  });
  cleanups.push(() => runtime.dispose());
  const { session } = await runtime.createSession(location);
  void runtime.prompt(session.id, "Look at the file.").catch(() => undefined);
  return { events, runtime, sessionId: session.id, uploads };
}

describe("stopping while media is read", () => {
  it("ends a video decode and tells main to drop it", async () => {
    const { events, runtime, sessionId } = await setup("clip.mp4");
    const request = await vi.waitFor(() => {
      const event = events.find(
        (candidate) =>
          candidate.type === "host-request" &&
          candidate.request.kind === "video",
      );
      expect(event).toBeDefined();
      return event as Extract<PineAgentEvent, { type: "host-request" }>;
    }, 5_000);

    await expect(runtime.abort(sessionId)).resolves.toEqual({ aborted: true });

    expect(events).toContainEqual({
      type: "host-request-cancelled",
      sessionId,
      requestId: request.requestId,
    });
    expect(events.filter((event) => event.type === "run-state").at(-1)).toEqual(
      expect.objectContaining({ state: "idle" }),
    );
    // A late answer is ignored.
    runtime.resolveHostRequest(request.requestId, { ok: false, error: "late" });
  }, 10_000);

  it("ends an upload to the provider", async () => {
    const { runtime, sessionId, uploads } = await setup("clip.wav");
    await vi.waitFor(() => expect(uploads).toHaveLength(1), 5_000);
    await expect(runtime.abort(sessionId)).resolves.toEqual({ aborted: true });
  }, 10_000);
});

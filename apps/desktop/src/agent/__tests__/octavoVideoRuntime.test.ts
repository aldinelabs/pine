// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  chatAnswer,
  startFakeTessera,
  type FakeTessera,
} from "@pine/tessera-client/testing";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../shared/agent";
import { READ_MEDIA_TOOL_NAME } from "../../shared/nativeMedia";
import { testMp4 } from "../media/__tests__/testVideo";
import { PineAgentRuntime } from "../runtime";
import { signedInAccess } from "./signedInAccess";

// Each test runs the whole agent, which takes seconds on a busy computer.
vi.setConfig({ testTimeout: 60_000 });

interface ChatBody {
  model: string;
  messages: { role: string; content: unknown }[];
  tools: { function: { name: string } }[];
}

let tessera: FakeTessera;
let root: string;
let runtime: PineAgentRuntime;
let location: Parameters<PineAgentRuntime["createSession"]>[0];
let events: PineAgentEvent[];

/** What the agent sent for the conversation itself; a title has one tool. */
const chats = () =>
  tessera.requests
    .filter(({ path }) => path === "/v1/chat/completions")
    .map(({ body }) => body as ChatBody)
    .filter(({ tools }) => tools?.length > 1);
const toolsOf = (chat: ChatBody) =>
  chat.tools.map((tool) => tool.function.name);

const callsReadMedia = {
  headers: { "Content-Type": "text/event-stream" },
  body: [
    {
      delta: {
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: "call_1",
            type: "function",
            function: {
              name: READ_MEDIA_TOOL_NAME,
              arguments: JSON.stringify({ path: "clip.mp4" }),
            },
          },
        ],
      },
    },
    { delta: {}, finish_reason: "tool_calls" },
  ]
    .map(
      (choice) =>
        `data: ${JSON.stringify({
          id: "chat-1",
          object: "chat.completion.chunk",
          created: 0,
          choices: [{ index: 0, ...choice }],
        })}\n\n`,
    )
    .concat("data: [DONE]\n\n")
    .join(""),
};

beforeEach(async () => {
  tessera = await startFakeTessera();
  tessera.behavior.models = [
    { id: "watches", input_modalities: ["text", "image", "video"] },
    { id: "sees", input_modalities: ["text", "image"] },
    {
      id: "frames",
      input_modalities: ["text", "image"],
      video_frames: true,
    },
  ].map((model) => ({ ...model, context_window: 200_000 }));
  let asked = false;
  tessera.behavior.octavo = (request) => {
    const body = request.body as ChatBody | undefined;
    if (
      request.path !== "/v1/chat/completions" ||
      !(body && body.tools?.length > 1)
    )
      return undefined;
    if (asked) return chatAnswer("Done", body.model);
    asked = true;
    return callsReadMedia;
  };
  const access = await signedInAccess(tessera);
  root = await mkdtemp(path.join(os.tmpdir(), "pine-octavo-video-"));
  location = {
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "source"),
    folders: [{ access: "read-write" as const, path: root }],
    sessionsRoot: path.join(root, "sessions"),
  };
  await mkdir(location.agentDir, { recursive: true });
  await mkdir(location.cwd, { recursive: true });
  await writeFile(
    path.join(location.agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: "octavo-account",
      defaultModel: "watches",
    }),
  );
  events = [];
  runtime = new PineAgentRuntime({
    requestAccessToken: access.accessToken,
    emit: (event) => {
      if (event.type !== "host-request") {
        events.push(event as PineAgentEvent);
        return;
      }
      if (event.request.kind === "video") {
        runtime.resolveHostRequest(event.requestId, {
          ok: true,
          response: {
            kind: "video",
            result: {
              durationSeconds: 12,
              width: 640,
              height: 360,
              startSeconds: 0,
              endSeconds: 12,
              frames: [{ timestampSeconds: 6, jpegBase64: "AQEB" }],
            },
          },
        });
        return;
      }
      runtime.resolveHostRequest(event.requestId, {
        ok: false,
        error: "Not here.",
      });
    },
  });
  await runtime.setOctavoAccount({ octavoUrl: tessera.config.octavoUrl });
});
afterEach(async () => {
  await runtime.dispose();
  await tessera.close();
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

async function say(id: string, text: string) {
  events.length = 0;
  await runtime.prompt(id, text);
  await vi.waitFor(
    () =>
      expect(events).toContainEqual(
        expect.objectContaining({ type: "run-state", state: "idle" }),
      ),
    20_000,
  );
}

it("shows a video to a model that Octavo says watches it", async () => {
  const video = testMp4(12);
  await writeFile(path.join(location.cwd, "clip.mp4"), video);
  const { session } = await runtime.createSession(location);
  await say(session.id, "What happens in clip.mp4?");
  await say(session.id, "And then?");

  const [asked, shown, later] = chats();
  expect(toolsOf(asked)).toContain(READ_MEDIA_TOOL_NAME);
  expect(shown.messages.at(-2)?.role).toBe("tool");
  expect(shown.messages.at(-1)).toEqual({
    role: "user",
    content: [
      { type: "text", text: expect.stringContaining("clip.mp4") },
      {
        type: "video_url",
        video_url: {
          url: `data:video/mp4;base64,${video.toString("base64")}`,
        },
      },
    ],
  });
  // The whole earlier request leads the next one, so the cache holds.
  expect(later.messages.slice(0, shown.messages.length)).toEqual(
    shown.messages,
  );

  await runtime.selectModel(
    location.agentDir,
    "octavo-account",
    "sees",
    "off",
    session.id,
  );
  await say(session.id, "What about now?");
  const other = chats().at(-1)!;
  expect(other.model).toBe("sees");
  expect(toolsOf(other)).not.toContain(READ_MEDIA_TOOL_NAME);
  const sent = JSON.stringify(other.messages);
  expect(sent).toContain("cannot see video");
  expect(sent).not.toContain("video_url");
  expect(sent).not.toContain("pine-native-media");
});

it("shows the frames to a model that Octavo says takes only those", async () => {
  await writeFile(path.join(location.cwd, "clip.mp4"), testMp4(12));
  const { session } = await runtime.createSession(location);
  await runtime.selectModel(
    location.agentDir,
    "octavo-account",
    "frames",
    "off",
    session.id,
  );
  await say(session.id, "What happens in clip.mp4?");

  const [asked, shown] = chats();
  expect(asked.model).toBe("frames");
  expect(toolsOf(asked)).toContain(READ_MEDIA_TOOL_NAME);
  expect(shown.messages.at(-1)).toEqual({
    role: "user",
    content: [
      { type: "text", text: expect.stringContaining("clip.mp4") },
      { type: "text", text: "0:06.0" },
      { type: "image_url", image_url: { url: "data:image/jpeg;base64,AQEB" } },
    ],
  });
});

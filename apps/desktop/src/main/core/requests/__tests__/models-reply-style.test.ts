import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  CANCEL_REPLY_SUGGESTION_CHANNEL,
  SUGGEST_REPLY_CHANNEL,
} from "../../../../shared/promptRewrite";
import type { PineCore } from "../../pineCore";
import { registerModelRequests } from "../models";

type Handler = (context: unknown, request?: unknown) => unknown;

const context = { conversation: [{ role: "user", text: "整理 docs" }] };
let root: string;
let list: ReturnType<typeof vi.fn>;
let suggestReply: ReturnType<typeof vi.fn>;
let cancelReplySuggestion: ReturnType<typeof vi.fn>;
let call: (channel: string, request: unknown) => Promise<unknown>;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-reply-style-"));
  await mkdir(path.join(root, "p1", "cwd"), { recursive: true });
  await writeFile(
    path.join(root, "p1", "cwd", "s.jsonl"),
    JSON.stringify({
      type: "message",
      timestamp: "2026-12-01T00:00:00.000Z",
      message: { role: "user", content: "搞定它" },
    }),
  );
  list = vi.fn().mockResolvedValue([{ id: "p1" }]);
  suggestReply = vi.fn().mockResolvedValue({ suggestions: ["继续"] });
  cancelReplySuggestion = vi.fn().mockResolvedValue({ cancelled: false });
  const handlers = new Map<string, Handler>();
  registerModelRequests({
    repository: {
      list,
      dataPaths: (id: string) => ({ sessionsRoot: path.join(root, id) }),
    },
    runtimes: { suggestReply, cancelReplySuggestion },
    handle: (channel: string, handler: Handler) =>
      handlers.set(channel, handler),
  } as unknown as PineCore);
  call = (channel, request) =>
    Promise.resolve(handlers.get(channel)!({ clientId: 7 }, request));
});
afterEach(() => rm(root, { recursive: true, force: true }));

it("adds the user's recent prompts only when asked to", async () => {
  await call(SUGGEST_REPLY_CHANNEL, { context });
  expect(list).not.toHaveBeenCalled();
  expect(suggestReply).toHaveBeenLastCalledWith({ context }, 7);

  await call(SUGGEST_REPLY_CHANNEL, { context, matchStyle: true });
  expect(suggestReply).toHaveBeenLastCalledWith(
    { context, matchStyle: true },
    7,
    ["搞定它"],
  );
});

it("asks no model when cancelled while the prompts are read", async () => {
  const pending = call(SUGGEST_REPLY_CHANNEL, {
    context,
    matchStyle: true,
    requestId: "r1",
  });
  expect(
    await call(CANCEL_REPLY_SUGGESTION_CHANNEL, { requestId: "r1" }),
  ).toEqual({ cancelled: true });
  expect(await pending).toEqual({ suggestions: [] });
  expect(suggestReply).not.toHaveBeenCalled();
});

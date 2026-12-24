import {
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { UsageReportService } from "../usageReport";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-usage-report-"));
});
afterEach(() => rm(root, { force: true, recursive: true }));

const START = "2026-12-05T10:00:00.000Z";
const usage = (input: number, total = 0) => ({
  input,
  output: 1,
  cacheRead: 2,
  cacheWrite: 3,
  totalTokens: input + 6,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total },
});
const session = (timestamp = START) => ({ type: "session", timestamp });
const reply = (input: number, cost = 0, timestamp = START, model = "big") => ({
  type: "message",
  timestamp,
  message: {
    role: "assistant",
    content: [],
    provider: "openai",
    model,
    usage: usage(input, cost),
  },
});
const tool = (toolName: string, details: unknown) => ({
  type: "message",
  timestamp: START,
  message: { role: "toolResult", toolName, content: [], details },
});

async function write(file: string, entries: (object | string)[]) {
  const target = path.join(root, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(
    target,
    entries
      .map((entry) =>
        typeof entry === "string" ? entry : JSON.stringify(entry),
      )
      .join("\n"),
  );
  return target;
}

const cacheFile = () => path.join(root, "usage-cache.json");
const create = () =>
  new UsageReportService({
    cacheFile: cacheFile(),
    sources: () =>
      Promise.resolve([
        { directory: path.join(root, "chats"), kind: "chat", projectId: "p1" },
        {
          directory: path.join(root, "side"),
          kind: "sideChat",
          projectId: "p1",
        },
        { directory: path.join(root, "usage"), kind: "other", projectId: null },
        { directory: path.join(root, "none"), kind: "chat", projectId: "p2" },
      ]),
  });
const rowsOf = async (service = create(), timeZone = "UTC") =>
  (await service.report(timeZone)).rows;

it("adds up each kind of work by day, model and project", async () => {
  await write("chats/a.jsonl", [
    session(),
    { type: "message", timestamp: START, message: { role: "user" } },
    reply(10, 0.5),
    reply(20, 0.25),
    // Failed before the model answered.
    {
      ...reply(0),
      message: {
        role: "assistant",
        provider: "openai",
        model: "big",
        usage: {},
      },
    },
    { type: "compaction", timestamp: START, summary: "", usage: usage(5) },
    { type: "compaction", timestamp: START, summary: "" },
    {
      type: "usage",
      kind: "cache_warm",
      timestamp: START,
      provider: "openai",
      model: "big",
      usage: usage(1),
    },
    tool("generate_image", {
      providerId: "openai-codex",
      model: "image",
      usage: usage(7),
    }),
    tool("read", { model: "x", usage: usage(1) }),
  ]);
  await write("side/parent/b.jsonl", [session(), reply(4)]);
  await write("usage/2026-12.jsonl", [
    {
      type: "usage",
      kind: "title",
      timestamp: START,
      provider: "openai",
      model: "small",
      usage: usage(3),
    },
  ]);

  const day = "2026-12-05";
  const common = { day, providerId: "openai", modelId: "big", projectId: "p1" };
  const one = { calls: 1, output: 1, cacheRead: 2, cacheWrite: 3, cost: 0 };
  expect(await rowsOf()).toEqual([
    {
      ...common,
      kind: "chat",
      calls: 2,
      input: 30,
      output: 2,
      cacheRead: 4,
      cacheWrite: 6,
      cost: 0.75,
    },
    { ...common, ...one, kind: "compaction", input: 5 },
    { ...common, ...one, kind: "cache", input: 1 },
    {
      ...common,
      ...one,
      kind: "image",
      providerId: "openai-codex",
      modelId: "image",
      input: 7,
    },
    { ...common, ...one, kind: "sideChat", input: 4 },
    {
      ...common,
      ...one,
      kind: "title",
      modelId: "small",
      projectId: null,
      input: 3,
    },
  ]);
});

it("leaves out the entries a fork copied from the original", async () => {
  await write("chats/fork.jsonl", [
    session(),
    { type: "model_change", timestamp: START, provider: "x", modelId: "y" },
    reply(100, 1, "2026-12-04T10:00:00.000Z", "copied"),
    // Still tells which model compacts.
    { type: "compaction", timestamp: START, usage: usage(5) },
    reply(10),
  ]);
  expect(await rowsOf()).toMatchObject([
    { kind: "compaction", modelId: "copied", input: 5 },
    { kind: "chat", modelId: "big", input: 10 },
  ]);
});

it("counts a video once, however often it was checked", async () => {
  const job = { id: "job", model: "video", cost: 0.4 };
  await write("chats/a.jsonl", [
    session(),
    tool("generate_video", { id: "job", model: "video" }),
    tool("get_video_generation", job),
    tool("get_video_generation", job),
  ]);
  expect(await rowsOf()).toMatchObject([
    { kind: "video", providerId: "openrouter", calls: 1, cost: 0.4 },
  ]);
});

it("still counts what a deleted turn used, as the kind it was", async () => {
  await write("side/a.jsonl", [
    session(),
    {
      type: "usage",
      timestamp: START,
      kind: "pine.deleted-reply",
      provider: "openai",
      model: "big",
      usage: usage(10, 0.5),
    },
    {
      type: "custom",
      customType: "pine.deleted-media",
      timestamp: START,
      data: {
        toolName: "generate_image",
        details: { model: "painter", usage: usage(1, 0.25) },
      },
    },
  ]);
  expect(await rowsOf()).toMatchObject([
    { kind: "sideChat", modelId: "big", input: 10, cost: 0.5 },
    { kind: "image", modelId: "painter", cost: 0.25 },
  ]);
});

it("skips damaged and unfinished lines, and reads long ones", async () => {
  await write("chats/a.jsonl", [
    session(),
    '{"type":"message","message":{"role":"assistant",',
    {
      ...reply(10),
      message: { ...reply(10).message, content: "字".repeat(1_500_000) },
    },
    reply(20),
    '{"type":"message","timestamp":"2026-12-05T10:00:00.000Z","message":{"role":"assistant"',
  ]);
  expect(await rowsOf()).toMatchObject([{ calls: 2, input: 30 }]);
});

it("puts a request on its day in the asked time zone", async () => {
  await write("chats/a.jsonl", [
    session(),
    reply(1, 0, "2026-12-05T18:14:59.000Z"),
    reply(2, 0, "2026-12-05T18:15:00.000Z"),
  ]);
  const service = create();
  expect(await rowsOf(service)).toMatchObject([
    { day: "2026-12-05", input: 3 },
  ]);
  // Midnight in Kathmandu, at 5:45 before UTC.
  expect(await rowsOf(service, "Asia/Kathmandu")).toMatchObject([
    { day: "2026-12-05", input: 1 },
    { day: "2026-12-06", input: 2 },
  ]);
});

it("reads again only what changed, also after a restart", async () => {
  const kept = await write("chats/kept.jsonl", [session(), reply(1)]);
  const gone = await write("chats/gone.jsonl", [session(), reply(10)]);
  expect(await rowsOf()).toMatchObject([{ input: 11 }]);

  // What the cache says about an unchanged file is taken as it is.
  const cache = await readFile(cacheFile(), "utf8");
  await writeFile(
    cacheFile(),
    cache.replace('"big",1,1,1,2,3,0', '"big",1,1000,1,2,3,0'),
  );
  const service = create();
  expect(await rowsOf(service)).toMatchObject([{ input: 1_010 }]);

  await appendFile(kept, `\n${JSON.stringify(reply(5))}`);
  await rm(gone);
  expect(await rowsOf(service)).toMatchObject([{ calls: 2, input: 6 }]);
  expect(await readFile(cacheFile(), "utf8")).not.toContain("gone.jsonl");

  await writeFile(cacheFile(), "damaged");
  expect(await rowsOf()).toMatchObject([{ calls: 2, input: 6 }]);
});

import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  recordUsage,
  usageFromResponse,
  USAGE_LEDGER_DIRECTORY,
} from "../usageLedger";

let agentDir: string;
beforeEach(async () => {
  agentDir = await mkdtemp(path.join(tmpdir(), "pine-usage-ledger-"));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(agentDir, { force: true, recursive: true });
});

const usage = (totalTokens: number, total = 0) => ({
  input: totalTokens,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total },
});
const note = (totalTokens: number) => ({
  kind: "title" as const,
  provider: "openai",
  model: "small",
  usage: usage(totalTokens),
});

it("adds a line for each call, in one file for each month", async () => {
  const december = new Date("2026-12-05T10:00:00Z");
  await recordUsage(agentDir, note(10), december);
  await recordUsage(agentDir, note(20), december);
  await recordUsage(agentDir, note(30), new Date("2027-01-01T00:00:00Z"));
  // Nothing was used.
  await recordUsage(agentDir, note(0), december);
  await recordUsage(agentDir, { ...note(0), usage: undefined }, december);

  const directory = path.join(agentDir, USAGE_LEDGER_DIRECTORY);
  expect((await readdir(directory)).sort()).toEqual([
    "2026-12.jsonl",
    "2027-01.jsonl",
  ]);
  const lines = (await readFile(path.join(directory, "2026-12.jsonl"), "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as unknown);
  expect(lines).toEqual([
    {
      type: "usage",
      timestamp: "2026-12-05T10:00:00.000Z",
      ...note(10),
    },
    expect.objectContaining({ usage: usage(20) }),
  ]);
});

it("does not fail the work when it cannot be written", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  await writeFile(path.join(agentDir, USAGE_LEDGER_DIRECTORY), "a file");
  await expect(recordUsage(agentDir, note(10))).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledOnce();
});

it("reads the usage of an OpenAI-style response", () => {
  expect(
    usageFromResponse({ input_tokens: 7, output_tokens: 2, cost: 0.1 }),
  ).toEqual({ ...usage(9, 0.1), input: 7, output: 2 });
  for (const value of [undefined, null, "9", {}, { total_tokens: "9" }])
    expect(usageFromResponse(value)).toBeUndefined();
});

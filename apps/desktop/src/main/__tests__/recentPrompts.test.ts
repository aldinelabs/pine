import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { markWeChatMessage } from "../../shared/assistant";
import {
  REPLY_STYLE_SAMPLE_COUNT,
  REPLY_STYLE_SAMPLE_LENGTH,
  REPLY_STYLE_TOTAL_LENGTH,
} from "../../shared/promptRewrite";
import { dispatchedMessage } from "../../shared/sessions";
import {
  BATCH_IDLE_MS,
  BATCH_MAX_AGE_MS,
  readRecentPrompts,
  RecentPromptBatch,
  userWrittenPrompt,
} from "../recentPrompts";

let root: string;
const START = Date.parse("2026-12-01T00:00:00.000Z");
const at = (minute: number) => new Date(START + minute * 60_000);

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-recent-prompts-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

function message(minute: number, text: string, role = "user") {
  return {
    type: "message",
    timestamp: at(minute).toISOString(),
    message: { role, content: [{ type: "text", text }] },
  };
}

/** Writes a session file last changed at its last entry's time. */
async function session(
  project: string,
  name: string,
  minute: number,
  entries: object[],
): Promise<string> {
  const sessionsRoot = path.join(root, project, "sessions");
  const file = path.join(sessionsRoot, "--cwd--", `${name}.jsonl`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(
    file,
    entries.map((entry) => JSON.stringify(entry)).join("\n"),
  );
  await utimes(file, at(minute), at(minute));
  return sessionsRoot;
}

describe("userWrittenPrompt", () => {
  it("keeps what the user typed, without Pine's blocks and marks", () => {
    expect(userWrittenPrompt("  继续吧 ")).toBe("继续吧");
    expect(userWrittenPrompt(markWeChatMessage("到哪了"))).toBe("到哪了");
    expect(
      userWrittenPrompt(
        '<pine_attachments version="1">\n{"attachments":[]}\n</pine_attachments>\n\n看看这个',
      ),
    ).toBe("看看这个");
  });

  it("leaves out messages the user did not write", () => {
    expect(
      userWrittenPrompt("[Sub-session of abc. Pine passes it on.]\n\nDo it."),
    ).toBeUndefined();
    expect(
      userWrittenPrompt('[Message from session "Docs" (abc)]\n\nDo it.'),
    ).toBeUndefined();
    expect(userWrittenPrompt(dispatchedMessage("Do it."))).toBeUndefined();
    expect(
      userWrittenPrompt(
        '<automation_run name="a" trigger="manual" started="now">\n\n## Instructions\nDo it.\n\n## How this run works\nAlone.\n</automation_run>',
      ),
    ).toBeUndefined();
  });

  it("leaves out commands, long text and anything holding a key", () => {
    expect(userWrittenPrompt("/compact")).toBeUndefined();
    expect(
      userWrittenPrompt("x ".repeat(REPLY_STYLE_SAMPLE_LENGTH)),
    ).toBeUndefined();
    expect(
      userWrittenPrompt("用这个 test-4f9a8b7c6d5e4f3a2b1c 试试"),
    ).toBeUndefined();
    expect(userWrittenPrompt("")).toBeUndefined();
  });
});

describe("readRecentPrompts", () => {
  it("takes the latest prompts of every project, oldest first, once each", async () => {
    const a = await session("a", "one", 9, [
      message(1, "先看看"),
      message(2, "已看完。", "assistant"),
      message(3, "继续"),
      message(9, "推送"),
    ]);
    const b = await session("b", "two", 6, [
      message(5, "继续"),
      message(6, "好看点"),
    ]);
    expect(await readRecentPrompts([a, b, path.join(root, "missing")])).toEqual(
      ["先看看", "继续", "好看点", "推送"],
    );
  });

  it("leaves out suggestions the user accepted", async () => {
    const sessions = await session("a", "one", 3, [
      message(1, "整理 docs"),
      {
        type: "custom",
        customType: "pine.reply-suggestion",
        timestamp: at(2).toISOString(),
        data: { text: "按日期排序", alternatives: ["按日期排序"], index: 0 },
      },
      message(3, "按日期排序"),
    ]);
    expect(await readRecentPrompts([sessions])).toEqual(["整理 docs"]);
  });

  it("keeps the newest within the count and the total length", async () => {
    const many = await session(
      "many",
      "one",
      100,
      Array.from({ length: 100 }, (_, index) =>
        message(index + 1, `第 ${index + 1} 条`),
      ),
    );
    const batch = await readRecentPrompts([many]);
    expect(batch).toHaveLength(REPLY_STYLE_SAMPLE_COUNT);
    expect(batch.at(-1)).toBe("第 100 条");

    const long = await session(
      "long",
      "one",
      50,
      Array.from({ length: 50 }, (_, index) =>
        message(index + 1, `${index + 1} ${"字".repeat(390)}`),
      ),
    );
    const bounded = await readRecentPrompts([long]);
    expect(bounded.join("").length).toBeLessThanOrEqual(
      REPLY_STYLE_TOTAL_LENGTH,
    );
    expect(bounded.at(-1)).toMatch(/^50 /);
  });

  it("skips a damaged line", async () => {
    const sessions = await session("a", "one", 2, [message(1, "好")]);
    const file = path.join(sessions, "--cwd--", "two.jsonl");
    await writeFile(
      file,
      `sage":{"role":"user"}}\n${JSON.stringify(message(2, "行"))}`,
    );
    expect(await readRecentPrompts([sessions])).toEqual(["好", "行"]);
  });
});

describe("RecentPromptBatch", () => {
  let now: number;
  let read: ReturnType<typeof vi.fn<() => Promise<string[]>>>;
  let batch: RecentPromptBatch;

  beforeEach(() => {
    now = START;
    let count = 0;
    read = vi.fn(() => Promise.resolve([`batch ${++count}`]));
    batch = new RecentPromptBatch(read, () => now);
  });

  it("stays the same in use, then changes once it is old", async () => {
    const step = BATCH_IDLE_MS / 2;
    for (; now < START + BATCH_MAX_AGE_MS; now += step)
      expect(await batch.get()).toEqual(["batch 1"]);
    expect(await batch.get()).toEqual(["batch 2"]);
    now += step;
    expect(await batch.get()).toEqual(["batch 2"]);
  });

  it("changes after a pause long enough for the cache to expire", async () => {
    await batch.get();
    now += BATCH_IDLE_MS;
    expect(await batch.get()).toEqual(["batch 2"]);
  });

  it("reads once for requests at the same time", async () => {
    expect(await Promise.all([batch.get(), batch.get()])).toEqual([
      ["batch 1"],
      ["batch 1"],
    ]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("keeps the last batch when reading fails, and tries again", async () => {
    await batch.get();
    now += BATCH_MAX_AGE_MS;
    read.mockRejectedValueOnce(new Error("unreadable"));
    expect(await batch.get()).toEqual(["batch 1"]);
    now += 1;
    expect(await batch.get()).toEqual(["batch 2"]);
  });
});

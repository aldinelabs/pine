import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import { describe, expect, it } from "vitest";
import {
  ASSISTANT_IDLE_RESET_MS,
  assistantCutIndex,
  assistantResetDue,
  assistantResetNote,
  quotedPassages,
  quoteSources,
  visibleStart,
} from "../context";
import { serializeQuoteMessage } from "../../../shared/quotes";
import { WECHAT_QUOTE_LABELS } from "../../../shared/wechatRemote";

const HOUR = 60 * 60 * 1000;
const T0 = Date.parse("2026-11-28T08:00:00.000Z");
let next = 0;

function base(minutes: number) {
  next += 1;
  return {
    id: `e${next}`,
    parentId: next > 1 ? `e${next - 1}` : null,
    timestamp: new Date(T0 + minutes * 60_000).toISOString(),
  };
}

function user(text: string, minutes = 0): SessionEntry {
  return {
    ...base(minutes),
    type: "message",
    message: { role: "user", content: [{ type: "text", text }], timestamp: 0 },
  };
}

function reply(text: string, minutes = 0): SessionEntry {
  return {
    ...base(minutes),
    type: "message",
    message: {
      role: "assistant",
      content: [{ type: "text", text }],
      timestamp: 0,
    },
  } as unknown as SessionEntry;
}

function notice(text: string, minutes = 0): SessionEntry {
  return {
    ...base(minutes),
    type: "custom_message",
    customType: "pine-session-notice",
    content: text,
    display: true,
  };
}

function compaction(firstKeptEntryId: string): SessionEntry {
  return {
    ...base(0),
    type: "compaction",
    summary: "out of view",
    firstKeptEntryId,
    tokensBefore: 0,
  };
}

/** n turns of about `tokens` tokens each, a minute apart. */
function turns(n: number, tokens = 1_000): SessionEntry[] {
  const words = "x".repeat(tokens * 4);
  return Array.from({ length: n }, (_, index) => [
    user(`turn ${index} ${words}`, index * 2),
    reply(`answer ${index} ${words}`, index * 2 + 1),
  ]).flat();
}

describe("assistantCutIndex", () => {
  it("keeps the latest turns that fit and cuts at a turn's start", () => {
    const entries = turns(10);
    const cut = assistantCutIndex(entries, 8_500);
    expect(cut).toBe(entries.length - 8);
    expect(entries[cut!]).toMatchObject({ type: "message" });
  });

  it("keeps the last turn whole when it alone is larger", () => {
    const entries = turns(3, 20_000);
    expect(assistantCutIndex(entries, 8_000)).toBe(4);
  });

  it("has nothing to cut while everything fits", () => {
    expect(assistantCutIndex(turns(2), 8_000)).toBeUndefined();
  });

  it("does not part a prompt from the notices Pine sent with it", () => {
    const words = "x".repeat(20_000);
    const entries = [
      user(`old ${words}`),
      reply("ok"),
      user("new"),
      notice("approval mode"),
      reply(words),
    ];
    expect(assistantCutIndex(entries, 8_000)).toBe(2);
  });

  it("counts only what is still in view", () => {
    const entries = turns(10);
    const kept = entries[entries.length - 8].id;
    const compacted = [...entries, compaction(kept)];
    expect(visibleStart(compacted)).toBe(entries.length - 8);
    expect(assistantCutIndex(compacted, 8_500)).toBeUndefined();
  });
});

describe("assistantResetDue", () => {
  it("resets after the user was away a while", () => {
    const entries = turns(10, 100);
    const last = Date.parse(entries[entries.length - 1].timestamp);
    expect(
      assistantResetDue(entries, { now: last + HOUR, contextWindow: 200_000 }),
    ).toBe(false);
    // Nothing older than the kept turns, so nothing to reset yet.
    expect(
      assistantResetDue(entries, {
        now: last + ASSISTANT_IDLE_RESET_MS,
        contextWindow: 200_000,
      }),
    ).toBe(false);
    const longer = turns(40, 400);
    const end = Date.parse(longer[longer.length - 1].timestamp);
    expect(
      assistantResetDue(longer, {
        now: end + ASSISTANT_IDLE_RESET_MS,
        contextWindow: 200_000,
      }),
    ).toBe(true);
  });

  it("resets once the context has grown", () => {
    const entries = turns(20);
    const now = Date.parse(entries[entries.length - 1].timestamp) + 1;
    expect(assistantResetDue(entries, { now, contextWindow: 200_000 })).toBe(
      false,
    );
    expect(assistantResetDue(entries, { now, contextWindow: 40_000 })).toBe(
      true,
    );
  });
});

describe("assistantResetNote", () => {
  it("points to recall and says nothing is lost", () => {
    const entries = turns(10);
    const note = assistantResetNote(entries, entries.length - 8);
    expect(note).toContain("12 messages");
    expect(note).toContain("recall");
    expect(note).toContain("nothing is lost");
  });
});

describe("quoteSources", () => {
  it("reads desktop quote cards and a WeChat quote", () => {
    const desktop = serializeQuoteMessage(
      [{ text: "the deploy plan", role: "assistant" }],
      "and this?",
    );
    expect(quotedPassages(desktop)).toEqual(["the deploy plan"]);
    expect(
      quotedPassages(`what about it\n${WECHAT_QUOTE_LABELS.zh}\n部署计划`),
    ).toEqual(["部署计划"]);
  });

  it("brings the source of a quote no longer in view, with what came before", () => {
    const old = [
      user("Which course should go first?", 0),
      reply("**Start** with the Rust course, then the Go one.", 1),
    ];
    const recent = [user("hi", 600), reply("hello", 601)];
    const entries = [...old, ...recent, compaction(recent[0].id)];
    const prompt = `why?\n${WECHAT_QUOTE_LABELS.en}\nStart with the Rust course, then the Go one.`;
    const [source] = quoteSources(entries, prompt);
    expect(source).toContain("User: Which course should go first?");
    expect(source).toContain("You: **Start** with the Rust course");
  });

  it("adds nothing for a quote still in view or found nowhere", () => {
    const entries = [user("hi"), reply("Start with the Rust course.")];
    expect(
      quoteSources(
        entries,
        `${WECHAT_QUOTE_LABELS.en}\nStart with the Rust course.`,
      ),
    ).toEqual([]);
    expect(
      quoteSources(entries, `${WECHAT_QUOTE_LABELS.en}\nsomething else said`),
    ).toEqual([]);
  });
});

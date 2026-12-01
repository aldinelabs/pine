import { describe, expect, it } from "vitest";
import type { PineToolCall } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import {
  assistantActivity,
  showsInAssistantView,
  showsOnlyReplies,
} from "../activity";

type Message = Pick<PineTranscriptMessage, "role" | "status" | "blocks">;

const user: Message = {
  role: "user",
  status: "complete",
  blocks: [{ type: "text", text: "看看在跑什么" }],
};

function call(name: string, status: PineToolCall["status"]): PineToolCall {
  return { id: name, name, status, input: {} };
}

describe("assistantActivity", () => {
  it("types while waiting for the first reply", () => {
    expect(assistantActivity([user], true)).toEqual({ typing: true });
    // The first message of a conversation comes just after its turn starts.
    expect(assistantActivity([], true)).toEqual({ typing: false });
    expect(assistantActivity([user], false)).toEqual({ typing: false });
  });

  it("notes thinking, then the tool it is using", () => {
    const thinking: Message = {
      role: "assistant",
      status: "streaming",
      blocks: [{ type: "thinking", thinking: "…" }],
    };
    expect(assistantActivity([user, thinking], true).note).toEqual({
      kind: "thinking",
    });

    const overview = call("pine_overview", "running");
    const using: Message = {
      role: "assistant",
      status: "complete",
      blocks: [
        { type: "thinking", thinking: "…" },
        { type: "toolCall", toolCall: overview },
      ],
    };
    expect(assistantActivity([user, using], true)).toEqual({
      typing: true,
      note: { kind: "tool", toolCall: overview },
    });
  });

  it("keeps the latest step until the next one replaces it", () => {
    const done = call("pine_overview", "complete");
    const used: Message = {
      role: "assistant",
      status: "complete",
      blocks: [{ type: "toolCall", toolCall: done }],
    };
    // The tool finished at once and the next request has nothing yet.
    const next: Message = {
      role: "assistant",
      status: "streaming",
      blocks: [],
    };
    expect(assistantActivity([user, used, next], true)).toEqual({
      typing: true,
      note: { kind: "tool", toolCall: done },
    });
    // A reply being written does not clear it either.
    const writing: Message = {
      ...next,
      blocks: [{ type: "text", text: "都没" }],
    };
    expect(assistantActivity([user, used, writing], true).note).toEqual({
      kind: "tool",
      toolCall: done,
    });
    // A new turn starts without one.
    expect(assistantActivity([user, used, user], true)).toEqual({
      typing: true,
    });
  });

  it("stops typing once a reply ends the turn", () => {
    const reply: Message = {
      role: "assistant",
      status: "complete",
      blocks: [{ type: "text", text: "都没在跑。" }],
    };
    expect(assistantActivity([user, reply], true)).toEqual({ typing: false });

    const writing: Message = { ...reply, status: "streaming" };
    expect(assistantActivity([user, writing], true)).toEqual({
      typing: true,
    });
  });
});

describe("showsInAssistantView", () => {
  it("leaves out a compaction, which never shows in the Orchestrator's chat", () => {
    expect(
      showsInAssistantView({
        role: "assistant",
        status: "complete",
        blocks: [
          { type: "compaction", compaction: { id: "c1", status: "complete" } },
        ],
      }),
    ).toBe(false);
  });

  it("leaves out thinking, tool calls and text still being typed", () => {
    expect(showsInAssistantView(user)).toBe(true);
    expect(
      showsInAssistantView({
        role: "assistant",
        status: "complete",
        blocks: [
          { type: "thinking", thinking: "…" },
          { type: "toolCall", toolCall: call("pine_overview", "complete") },
        ],
      }),
    ).toBe(false);
    expect(
      showsInAssistantView({
        role: "assistant",
        status: "streaming",
        blocks: [{ type: "text", text: "好，我" }],
      }),
    ).toBe(false);
    expect(
      showsInAssistantView({
        role: "assistant",
        status: "complete",
        blocks: [
          { type: "toolCall", toolCall: call("dispatch_task", "complete") },
        ],
      }),
    ).toBe(false);
  });
});

describe("showsOnlyReplies", () => {
  const written = (blocks: PineTranscriptMessage["blocks"]) => ({
    id: "m",
    role: "assistant" as const,
    status: "complete" as const,
    blocks,
  });

  it("joins a message that shows reply text alone", () => {
    expect(
      showsOnlyReplies(
        written([
          { type: "thinking", thinking: "…" },
          { type: "text", text: "好。" },
        ]),
      ),
    ).toBe(true);
  });

  it("does not join one with a card of its own, or no reply", () => {
    expect(
      showsOnlyReplies(
        written([
          {
            type: "sessionNotice",
            notice: { sessionId: "s", projectId: "p", state: "finished" },
          },
        ]),
      ),
    ).toBe(false);
    expect(showsOnlyReplies(written([{ type: "text", text: " " }]))).toBe(
      false,
    );
  });

  it("joins one with a report, which shows nothing", () => {
    expect(
      showsOnlyReplies(
        written([
          {
            type: "sessionNotice",
            notice: { sessionId: "s", projectId: "p", state: "finished" },
          },
          { type: "text", text: "跑完了。" },
        ]),
      ),
    ).toBe(true);
  });
});

describe("a turn kept quiet", () => {
  const quietCall = (status: "running" | "complete" | "error") => ({
    role: "assistant" as const,
    status: "complete" as const,
    blocks: [
      {
        type: "toolCall" as const,
        toolCall: { id: "q", name: "stay_quiet", status, input: {} },
      },
    ],
  });

  it("ends the typing bubble as quiet", () => {
    expect(assistantActivity([user, quietCall("complete")], true)).toEqual({
      typing: false,
      quiet: true,
    });
  });

  it("keeps typing when staying quiet was refused", () => {
    expect(assistantActivity([user, quietCall("error")], true).typing).toBe(
      true,
    );
  });
});

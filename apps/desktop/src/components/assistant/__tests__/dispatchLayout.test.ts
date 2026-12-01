import { describe, expect, it } from "vitest";
import { DISPATCH_TASK_TOOL_NAME } from "@/shared/assistant";
import type { PineTranscriptMessage } from "@/stores/session";
import { dispatchLayout } from "../dispatchLayout";

type Message = Pick<PineTranscriptMessage, "id" | "role" | "status" | "blocks">;

const user = (id: string): Message => ({
  id,
  role: "user",
  status: "complete",
  blocks: [{ type: "text", text: "派个活" }],
});
const reply = (id: string, text = "好。"): Message => ({
  id,
  role: "assistant",
  status: "complete",
  blocks: [{ type: "text", text }],
});
const dispatch = (id: string, callId: string): Message => ({
  id,
  role: "assistant",
  status: "complete",
  blocks: [
    {
      type: "toolCall",
      toolCall: {
        id: callId,
        name: DISPATCH_TASK_TOOL_NAME,
        status: "complete",
        input: { projectId: "p", title: "修复登录" },
        output: { details: { sessionId: "s", projectId: "p" } },
      },
    },
  ],
});
const report = (id: string): Message => ({
  id,
  role: "assistant",
  status: "complete",
  blocks: [
    {
      type: "sessionNotice",
      notice: { sessionId: "s", projectId: "p", state: "finished" },
    },
  ],
});

const keys = (pills?: { key: string }[]) => (pills ?? []).map((p) => p.key);

describe("dispatchLayout", () => {
  it("puts a dispatch atop the reply that follows it", () => {
    const layout = dispatchLayout(
      [user("u"), dispatch("d", "call"), reply("r")],
      false,
    );
    expect(keys(layout.pills.get("r")?.top)).toEqual(["dispatch:call"]);
    expect(layout.placed.has("call")).toBe(true);
  });

  it("puts a dispatch made after the last words beneath them", () => {
    const layout = dispatchLayout(
      [user("u"), reply("r"), dispatch("d", "call")],
      false,
    );
    expect(keys(layout.pills.get("r")?.bottom)).toEqual(["dispatch:call"]);
  });

  it("holds a dispatch while its reply is still to come", () => {
    const layout = dispatchLayout(
      [user("u"), reply("r"), dispatch("d", "call")],
      true,
    );
    expect(layout.pills.get("r")).toBeUndefined();
    expect(layout.placed.has("call")).toBe(true);
  });

  it("puts a report atop the reply it drew", () => {
    const layout = dispatchLayout(
      [user("u"), dispatch("d", "call"), reply("r1"), report("n"), reply("r2")],
      false,
    );
    expect(keys(layout.pills.get("r2")?.top)).toEqual(["report:n"]);
    expect(layout.placed.has("n")).toBe(true);
  });

  it("keeps a card for a report with no reply", () => {
    const layout = dispatchLayout([user("u"), reply("r"), report("n")], false);
    expect(layout.placed.has("n")).toBe(false);
  });

  it("never carries a pill across the user's next message", () => {
    const layout = dispatchLayout(
      [user("u1"), dispatch("d", "call"), user("u2"), reply("r")],
      false,
    );
    expect(layout.pills.get("r")).toBeUndefined();
    expect(layout.placed.has("call")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { PINE_SESSION_NOTICE_TYPE } from "@/shared/sessions";
import { quietTurnOf, type QuietEntry } from "../stayQuiet";

const user = (text = "派个活"): QuietEntry => ({
  type: "message",
  message: { role: "user", content: [{ type: "text", text }] },
});
const reply = (text: string): QuietEntry => ({
  type: "message",
  message: { role: "assistant", content: [{ type: "text", text }] },
});
const toolCallOnly: QuietEntry = {
  type: "message",
  message: {
    role: "assistant",
    content: [
      { type: "toolCall", id: "c", name: "pine_overview", arguments: {} },
    ],
  },
};
const report: QuietEntry = {
  type: "custom_message",
  customType: PINE_SESSION_NOTICE_TYPE,
  details: { sessionId: "s", projectId: "p", state: "finished" },
};

describe("quietTurnOf", () => {
  it("lets a turn a report started stay quiet", () => {
    expect(
      quietTurnOf([user(), reply("派出去了。"), report, toolCallOnly]),
    ).toEqual({
      startedBy: "report",
      wrote: false,
    });
  });

  it("keeps a turn the user started speaking", () => {
    expect(quietTurnOf([user(), toolCallOnly]).startedBy).toBe("user");
  });

  it("keeps speaking while the user still waits, though a report came in", () => {
    expect(quietTurnOf([user(), toolCallOnly, report]).startedBy).toBe("user");
  });

  it("knows when the turn already wrote", () => {
    expect(
      quietTurnOf([user(), reply("好。"), report, reply("跑完了。")]),
    ).toEqual({ startedBy: "report", wrote: true });
  });
});

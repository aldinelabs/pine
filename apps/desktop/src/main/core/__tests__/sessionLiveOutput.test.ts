// @vitest-environment node
import { describe, expect, it } from "vitest";
import type {
  PineAgentEvent,
  PineAssistantMessageUpdate,
} from "../../../shared/agent";
import { SessionLiveOutputs } from "../sessionLiveOutput";

const sessionId = "s";

function follow() {
  const outputs = new SessionLiveOutputs();
  const send = (event: object) =>
    outputs.observe({ sessionId, ...event } as PineAgentEvent);
  return {
    send,
    start: (role = "assistant") =>
      send({ type: "message-start", messageId: "m", message: { role } }),
    update: (...updates: PineAssistantMessageUpdate[]) =>
      send({ type: "message-update", messageId: "m", updates }),
    end: () => send({ type: "message-end", messageId: "m", message: {} }),
    get: () => outputs.get(sessionId),
  };
}

describe("SessionLiveOutputs", () => {
  it("follows a message from thinking through text to a tool call", () => {
    const { start, update, get } = follow();

    start();
    expect(get()).toEqual({
      activity: { kind: "waiting" },
      messageId: "m",
      text: "",
    });
    update({ type: "thinking-start", contentIndex: 0, thinking: "secret" });
    expect(get()).toMatchObject({ activity: { kind: "thinking" }, text: "" });
    update(
      { type: "text-start", contentIndex: 1, text: "I " },
      { type: "text-delta", contentIndex: 1, delta: "will lo" },
    );
    expect(get()).toMatchObject({
      activity: { kind: "writing" },
      text: "I will lo",
    });
    update(
      { type: "text-end", contentIndex: 1, text: "I will look." },
      { type: "tool-call-start", contentIndex: 2, id: "c", name: "bash" },
      { type: "tool-call-delta", contentIndex: 2, input: { command: "l" } },
    );
    expect(get()).toMatchObject({
      activity: { kind: "calling-tool", tool: "bash" },
      text: "I will look.\n[tool bash]",
    });
  });

  it("names the tools still running once the message is complete", () => {
    const { start, update, end, send, get } = follow();

    start();
    update({ type: "text-start", contentIndex: 0, text: "Done" });
    end();
    expect(get()).toEqual({ activity: { kind: "waiting" }, text: "" });
    send({ type: "tool-start", toolCallId: "a", toolName: "bash" });
    send({ type: "tool-start", toolCallId: "b", toolName: "read" });
    send({ type: "tool-end", toolCallId: "a", toolName: "bash" });
    expect(get().activity).toEqual({ kind: "running-tools", tools: ["read"] });
  });

  it("ignores user messages and forgets a run that ended", () => {
    const { start, update, send, get } = follow();

    start("user");
    expect(get().messageId).toBeUndefined();
    send({ type: "compaction-start", compactionId: "c" });
    expect(get().activity).toEqual({ kind: "compacting" });
    send({ type: "compaction-end", compactionId: "c", status: "complete" });
    start();
    update({ type: "text-start", contentIndex: 0, text: "Cut sho" });
    send({ type: "run-state", state: "idle" });
    expect(get()).toEqual({ activity: { kind: "waiting" }, text: "" });
  });
});

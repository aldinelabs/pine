import { describe, expect, it } from "vitest";
import {
  SESSION_FORK_NOTICE,
  withoutUnfinishedStep,
  type ForkableEntry,
} from "../sessionFork";

function chain(...entries: Array<Omit<ForkableEntry, "id" | "parentId">>) {
  return entries.map((entry, index): ForkableEntry => ({
    ...entry,
    id: `e${index}`,
    parentId: index ? `e${index - 1}` : null,
  }));
}

const user = { type: "message", message: { role: "user", content: "Go" } };
const calls = (...ids: string[]) => ({
  type: "message",
  message: {
    role: "assistant",
    stopReason: "toolUse",
    content: ids.map((id) => ({ type: "toolCall", id })),
  },
});
const result = (toolCallId: string) => ({
  type: "message",
  message: { role: "toolResult", toolCallId },
});

describe("withoutUnfinishedStep", () => {
  it("keeps a conversation whose calls all have results", () => {
    const entries = chain(user, calls("a", "b"), result("a"), result("b"), {
      type: "custom",
    });
    expect(withoutUnfinishedStep(entries)).toEqual(entries);
  });

  it("leaves out a step still under way, results that did arrive included", () => {
    const entries = chain(
      user,
      calls("a"),
      result("a"),
      calls("b", "c"),
      { type: "custom" },
      result("b"),
    );
    expect(withoutUnfinishedStep(entries)).toEqual(entries.slice(0, 3));
  });

  it("keeps a request nobody has answered yet", () => {
    const entries = chain(user, calls("a"), result("a"), user);
    expect(withoutUnfinishedStep(entries)).toEqual(entries);
  });

  it("keeps a stopped response, whose calls are never replayed", () => {
    const stopped = calls("a");
    stopped.message.stopReason = "aborted";
    const entries = chain(user, stopped);
    expect(withoutUnfinishedStep(entries)).toEqual(entries);
  });

  it("tells the model where the copy stands", () => {
    expect(SESSION_FORK_NOTICE).toContain("This session is a fork");
    expect(SESSION_FORK_NOTICE).toContain("original");
  });
});

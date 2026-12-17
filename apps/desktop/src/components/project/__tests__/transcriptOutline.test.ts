import { describe, expect, it } from "vitest";
import type { PineContentBlock } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import { createTurnOutlines } from "../transcriptOutline";

function message(
  id: string,
  role: "assistant" | "user",
  ...blocks: PineContentBlock[]
): PineTranscriptMessage {
  return {
    id,
    role,
    blocks,
    createdAt: "2026-09-01T00:00:00Z",
    status: "complete",
  };
}
const text = (value: string): PineContentBlock => ({
  type: "text",
  text: value,
});
const call = (name: string): PineContentBlock => ({
  type: "toolCall",
  toolCall: { id: name, name, status: "complete" },
});

describe("createTurnOutlines", () => {
  const turns = ["u1", "u2", "u3"].map((id) => message(id, "user", text(id)));

  it("reads loaded turns from their messages and earlier ones from the saved session", () => {
    const read = createTurnOutlines();
    const outlines = read({
      turns,
      // The page starts inside the second turn.
      messages: [
        message("a2", "assistant", call("bash"), text("Second")),
        turns[2],
        message("a3", "assistant", text("Third")),
      ],
      saved: {
        u1: { tools: [{ name: "read" }], reply: "First" },
        u2: { tools: [{ name: "read" }], reply: "Old second" },
        u3: { tools: [], reply: "Old third" },
      },
      isRunning: true,
    });
    expect(Object.fromEntries(outlines)).toEqual({
      u1: { tools: [{ name: "read" }], reply: "First", live: false },
      u2: {
        tools: [{ name: "read" }, { name: "bash" }],
        reply: "Second",
        live: false,
      },
      u3: { tools: [], reply: "Third", live: true },
    });
  });

  it("gives a running turn whose user message is not loaded its new replies", () => {
    const outlines = createTurnOutlines()({
      turns,
      messages: [message("a3", "assistant", call("bash"))],
      saved: { u3: { tools: [], reply: "A note" } },
      isRunning: true,
    });
    expect(outlines.get("u3")).toEqual({
      tools: [{ name: "bash" }],
      reply: "A note",
      live: true,
    });
    expect(outlines.get("u1")).toEqual({ tools: [], live: false });
  });

  it("reads only the changed turn again while a reply streams", () => {
    const read = createTurnOutlines();
    const history = [
      turns[0],
      message("a1", "assistant", text("First")),
      turns[1],
      message("a2", "assistant", text("Second")),
      turns[2],
    ];
    const source = { turns, saved: {}, isRunning: true };
    const before = read({
      ...source,
      messages: [...history, message("a3", "assistant", text("Th"))],
    });
    const after = read({
      ...source,
      messages: [...history, message("a3", "assistant", text("Third"))],
    });
    expect(after.get("u1")).toBe(before.get("u1"));
    expect(after.get("u2")).toBe(before.get("u2"));
    expect(after.get("u3")?.reply).toBe("Third");
  });
});

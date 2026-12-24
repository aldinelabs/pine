import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import { describe, expect, it } from "vitest";
import {
  PINE_AUTHORIZATION_GRANT_ENTRY,
  PINE_DELETED_MEDIA_ENTRY,
  PINE_DELETED_TURN_MESSAGE,
  PINE_USER_TITLE_ENTRY,
} from "../../../shared/sessions";
import { PINE_CONTEXT_NOTICE } from "../context-notices";
import { entriesWithoutTurn } from "../turn-deletion";

const timestamp = "2026-01-01T00:00:00.000Z";

/** Entries linked one after another, unless one names its parent. */
function chain(...entries: Record<string, unknown>[]): SessionEntry[] {
  let previous: unknown = null;
  return entries.map((entry) => {
    const linked = { parentId: previous, timestamp, ...entry };
    previous = entry.id;
    return linked as unknown as SessionEntry;
  });
}
const user = (id: string) => ({
  id,
  type: "message",
  message: { role: "user", content: id },
});
const usage = { input: 1, output: 1, cost: { total: 1 } };
const assistant = (id: string) => ({
  id,
  type: "message",
  message: {
    role: "assistant",
    content: [],
    provider: "p",
    model: "m",
    usage,
  },
});
const custom = (id: string, customType: string) => ({
  id,
  type: "custom",
  customType,
  data: {},
});
const summarize = (entries: SessionEntry[]) =>
  entries.map(({ id, parentId, type }) => [id, parentId, type]);

describe("entriesWithoutTurn", () => {
  it("relinks what follows and keeps what the reply cost", () => {
    const entries = chain(
      user("u1"),
      assistant("a1"),
      user("u2"),
      assistant("a2"),
      user("u3"),
      assistant("a3"),
    );
    const result = entriesWithoutTurn(entries, entries, "u2");
    expect(summarize(result.slice(0, -2))).toEqual([
      ["u1", null, "message"],
      ["a1", "u1", "message"],
      ["a2", "a1", "usage"],
      ["u3", "a2", "message"],
      ["a3", "u3", "message"],
    ]);
    expect(result[2]).toMatchObject({ provider: "p", model: "m", usage });
    const [marker, edit] = result.slice(-2);
    expect(marker).toMatchObject({
      customType: PINE_DELETED_TURN_MESSAGE,
      parentId: "a3",
    });
    expect(edit).toMatchObject({
      type: "context_edit",
      targetId: marker.id,
      parentId: marker.id,
      replacement: null,
    });
  });

  it("ends the file on the active branch, not on an abandoned one", () => {
    const old = chain(user("u1"), assistant("a1"), user("old"), assistant("b"));
    const [edited] = chain({ ...user("u2"), parentId: "a1" });
    const entries = [...old, edited];
    const branch = [old[0], old[1], edited];
    const result = entriesWithoutTurn(entries, branch, "u2");
    expect(result.at(-2)!.parentId).toBe("a1");
    expect(result.map(({ id }) => id)).toContain("old");
    expect(result.map(({ id }) => id)).not.toContain("u2");
  });

  it("keeps session state that was saved during the turn", () => {
    const entries = chain(
      user("u1"),
      { id: "n", type: "custom_message", customType: PINE_CONTEXT_NOTICE },
      { id: "w", type: "custom_message", customType: "pine.session-notice" },
      { id: "s", type: "message", message: { role: "system", content: "" } },
      { id: "m", type: "model_change", provider: "p", modelId: "m" },
      custom("t", PINE_USER_TITLE_ENTRY),
      custom("g", PINE_AUTHORIZATION_GRANT_ENTRY),
      { id: "e", type: "context_edit", targetId: "w", replacement: null },
      user("u2"),
    );
    const result = entriesWithoutTurn(entries, entries, "u1");
    expect(result.slice(0, -2).map(({ id }) => id)).toEqual([
      "n",
      "s",
      "m",
      "t",
      "u2",
    ]);
    expect(result[0].parentId).toBeNull();
  });

  it("moves the start of a compaction's kept range off the deleted turn", () => {
    const compaction = {
      id: "c",
      type: "compaction",
      summary: "",
      firstKeptEntryId: "u1",
    };
    const kept = chain(user("u1"), user("u2"), assistant("a2"), compaction);
    expect(
      entriesWithoutTurn(kept, kept, "u1").find(({ id }) => id === "c"),
    ).toMatchObject({ firstKeptEntryId: "u2" });
    const only = chain(user("u1"), compaction);
    expect(
      entriesWithoutTurn(only, only, "u1").find(({ id }) => id === "c"),
    ).toMatchObject({ firstKeptEntryId: "c", parentId: null });
  });

  it("records what a deleted image cost without its prompt", () => {
    const entries = chain(user("u1"), {
      id: "i",
      type: "message",
      message: {
        role: "toolResult",
        toolName: "generate_image",
        content: [],
        details: { model: "m", usage, prompt: "private" },
      },
    });
    const image = entriesWithoutTurn(entries, entries, "u1")[0];
    expect(image).toMatchObject({
      customType: PINE_DELETED_MEDIA_ENTRY,
      data: { toolName: "generate_image", details: { model: "m", usage } },
    });
    expect(JSON.stringify(image)).not.toContain("private");
  });

  it("deletes only user messages that are on the branch", () => {
    const entries = chain(user("u1"), assistant("a1"));
    expect(() => entriesWithoutTurn(entries, entries, "a1")).toThrow();
    expect(() => entriesWithoutTurn(entries, entries, "x")).toThrow();
  });
});

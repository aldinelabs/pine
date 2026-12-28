import { describe, expect, it, vi } from "vitest";
import type { PineProject } from "../../../shared/projects";
import type { PineCore } from "../pineCore";
import { forgetPins, movePin } from "../sessionPins";
import { deleteSessionWithChildren } from "../subSessions";

type Pins = Record<string, string>;

function fixture(pins: Record<string, Pins>) {
  const projectOf = (id: string) =>
    ({ id, pinnedSessions: pins[id] }) as unknown as PineProject;
  const notifyLibraryChanged = vi.fn();
  const updatePinnedSessions = vi.fn(
    (id: string, change: (value: Pins) => Pins) => {
      pins[id] = change({ ...pins[id] });
      return Promise.resolve(projectOf(id));
    },
  );
  const core = {
    repository: {
      get: vi.fn((id: string) => Promise.resolve(projectOf(id))),
      updatePinnedSessions,
      dataPaths: () => ({ projectRoot: "/nowhere" }),
    },
    subSessionUpdates: { forget: vi.fn().mockResolvedValue(undefined) },
    runtimes: { deleteSession: vi.fn().mockResolvedValue(true) },
    assistant: { isConversation: vi.fn().mockResolvedValue(false) },
    notifySessionsDeleted: vi.fn(),
    notifyLibraryChanged,
  } as unknown as PineCore;
  return { core, pins, projectOf, notifyLibraryChanged, updatePinnedSessions };
}

describe("session pins", () => {
  it("go with a deleted session", async () => {
    const { core, pins, projectOf, notifyLibraryChanged } = fixture({
      a: { s1: "t1", s2: "t2" },
    });
    await deleteSessionWithChildren(core, 7, projectOf("a"), "s1");
    expect(pins.a).toEqual({ s2: "t2" });
    expect(notifyLibraryChanged).toHaveBeenCalledWith("projects");
  });

  it("write nothing for a session that was not pinned", async () => {
    const { core, projectOf, updatePinnedSessions } = fixture({
      a: { s1: "t1" },
      b: {},
    });
    await forgetPins(core, projectOf("a"), ["s2"]);
    await movePin(core, "s2", "a", "b");
    expect(updatePinnedSessions).not.toHaveBeenCalled();
  });

  it("move with a session to its new project", async () => {
    const { core, pins } = fixture({ a: { s1: "t1" }, b: { s3: "t3" } });
    await movePin(core, "s1", "a", "b");
    expect(pins).toEqual({ a: {}, b: { s3: "t3", s1: "t1" } });
  });
});

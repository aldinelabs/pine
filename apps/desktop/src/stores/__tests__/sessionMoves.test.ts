import { flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import type { SessionMovesChange } from "@/shared/sessionMoves";
import { useContentTabsStore } from "../contentTabs";
import { useProjectStore } from "../project";
import { useSessionStore } from "../session";
import { useSessionMovesStore } from "../sessionMoves";

const away = { phase: "away" as const, device: { id: "b", name: "Studio" } };
let announce: (change: SessionMovesChange) => void;
const list = vi.fn();
const onChanged = vi.fn((listener: typeof announce) => {
  announce = listener;
  return () => undefined;
});

beforeEach(() => {
  setActivePinia(createPinia());
  list.mockReset().mockResolvedValue({ one: away });
  onChanged.mockClear();
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { sessionMoves: { list, onChanged } },
  });
});

it("follows where a project's conversations are", async () => {
  const moves = useSessionMovesStore();
  await moves.load("project");
  await moves.load("project");
  expect(onChanged).toHaveBeenCalledOnce();
  expect(moves.stateOf("project", "one")).toEqual(away);
  expect(moves.stateOf("project", "two")).toBeUndefined();
  expect(moves.stateOf("project", undefined)).toBeUndefined();
});

it("reads a conversation anew once it can be continued here", async () => {
  const rejoin = vi
    .spyOn(useSessionStore(), "rejoin")
    .mockResolvedValue(undefined);
  const moves = useSessionMovesStore();
  await moves.load("project");
  expect(rejoin).not.toHaveBeenCalled();
  announce({ projectId: "project", moves: {}, arrived: ["one", "two"] });
  await flushPromises();
  expect(rejoin.mock.calls).toEqual([
    ["project", "one"],
    ["project", "two"],
  ]);
  expect(moves.stateOf("project", "one")).toBeUndefined();
});

it("reads what another device added, and stays where it is", async () => {
  const rejoin = vi
    .spyOn(useSessionStore(), "rejoin")
    .mockResolvedValue(undefined);
  const arrive = vi.spyOn(useContentTabsStore(), "arriveFromDevice");
  const moves = useSessionMovesStore();
  await moves.load("project");
  const kept = { sessionId: "three", device: "Mac" };
  announce({
    projectId: "project",
    moves: { one: away },
    updated: ["one"],
    kept,
  });
  expect(rejoin.mock.calls).toEqual([["project", "one"]]);
  expect(arrive).not.toHaveBeenCalled();
  expect(moves.kept).toEqual(kept);
  announce({ projectId: "project", moves: {}, arrived: ["one"] });
  expect(arrive).toHaveBeenCalledExactlyOnceWith("one", "project");
});

it("takes a sub-session to be where its conversation is", async () => {
  useProjectStore().projects = [
    { id: "project", sessionParents: { child: "one" } } as never,
  ];
  const moves = useSessionMovesStore();
  await moves.load("project");
  expect(moves.stateOf("project", "child")).toEqual(away);
  expect(moves.isShownHere("child")).toBe(true);
  expect(moves.isShownHere("two")).toBe(false);
});

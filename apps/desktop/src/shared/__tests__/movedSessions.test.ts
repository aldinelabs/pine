import { describe, expect, it } from "vitest";
import {
  PINE_SESSION_MOVED_ENTRY,
  pathAfterMoves,
  pathBeforeMoves,
  sessionMovesOf,
  valueAfterMoves,
  type SessionMove,
} from "../movedSessions";

const move = (from: string, to: string, since = 1): SessionMove => ({
  since,
  from: { name: "a", platform: "darwin" },
  to: { name: "b", platform: "win32" },
  cwd: from,
  places: [{ from, to }],
});

describe("paths of a moved conversation", () => {
  it("are read through every later move", () => {
    const moves = [move("/a/work", "C:\\work"), move("C:\\work", "/c/work", 2)];
    expect(pathAfterMoves("/a/work/src/x.ts", moves.slice(0, 1))).toBe(
      "C:\\work\\src\\x.ts",
    );
    expect(pathAfterMoves("/a/work/src/x.ts", moves)).toBe("/c/work/src/x.ts");
    expect(pathBeforeMoves("/c/work/src/x.ts", moves)).toBe("/a/work/src/x.ts");
  });

  it("stay as they are outside the places that moved", () => {
    const moves = [move("/a/work", "/b/work")];
    expect(pathAfterMoves("/a/workshop/x", moves)).toBe("/a/workshop/x");
    expect(pathAfterMoves("/etc/hosts", moves)).toBe("/etc/hosts");
  });

  it("are replaced only where a whole value is a path", () => {
    expect(
      valueAfterMoves(
        { path: "/a/work/x", text: "see /a/work/x", list: ["/a/work"], n: 1 },
        [move("/a/work", "/b")],
      ),
    ).toEqual({ path: "/b/x", text: "see /a/work/x", list: ["/b"], n: 1 });
  });
});

it("ignores move entries it cannot read", () => {
  const entry = (data: unknown) => ({
    type: "custom",
    customType: PINE_SESSION_MOVED_ENTRY,
    data,
  });
  const valid = move("/a", "/b");
  expect(
    sessionMovesOf([entry({ since: 1 }), { type: "message" }, entry(valid)]),
  ).toEqual([{ index: 2, move: valid }]);
});

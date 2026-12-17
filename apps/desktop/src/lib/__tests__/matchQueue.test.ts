import { expect, it } from "vitest";
import { matchQueue } from "../matchQueue";

/** Positions in the old queue that the new one kept; null for a new message. */
function kept(previous: string[], next: string[]): (number | null)[] {
  const items = previous.map((message, index) => ({ message, index }));
  return matchQueue(items, next).map((item) => item?.index ?? null);
}

it.each([
  ["a new message", ["a"], ["a", "b"], [0, null]],
  ["a withdrawn message", ["a", "b", "c"], ["a", "c"], [0, 2]],
  ["a message moved first", ["a", "b", "c"], ["c", "a", "b"], [2, 0, 1]],
  ["an equal new message", ["a"], ["a", "a"], [0, null]],
  ["the first of two equal messages leaving", ["a", "a"], ["a"], [1]],
  [
    "an equal message leaving from the front",
    ["a", "b", "a"],
    ["b", "a"],
    [1, 2],
  ],
  ["another queue", ["a"], ["b"], [null]],
  ["an empty queue", ["a"], [], []],
])("matches %s", (_, previous, next, expected) => {
  expect(kept(previous, next)).toEqual(expected);
});

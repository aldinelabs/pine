import { describe, expect, it } from "vitest";
import { readBlockState, writeBlockState } from "../blockState";

describe("block state", () => {
  it("keeps state per key and ignores blocks without one", () => {
    writeBlockState("message-1\ncode", { $done: true });
    writeBlockState(undefined, { $done: false });

    expect(readBlockState("message-1\ncode")).toEqual({ $done: true });
    expect(readBlockState(undefined)).toBeUndefined();
  });

  it("forgets the least recently written blocks past the limit", () => {
    writeBlockState("oldest", { $n: 0 });
    for (let index = 0; index < 200; index += 1) {
      writeBlockState(`block-${index}`, { $n: index });
    }

    expect(readBlockState("oldest")).toBeUndefined();
    expect(readBlockState("block-199")).toEqual({ $n: 199 });
  });
});

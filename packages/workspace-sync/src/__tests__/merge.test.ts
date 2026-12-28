import { describe, expect, it } from "vitest";
import { decodeText, mergeText } from "../merge";

describe("mergeText", () => {
  it.each([
    [
      "separate lines",
      "1\n2\n3\n4\n",
      "a\n2\n3\n4\n",
      "1\n2\n3\nb\n",
      "a\n2\n3\nb\n",
    ],
    ["the same change", "1\n2\n", "1\nx\n", "1\nx\n", "1\nx\n"],
    [
      "an insertion and a deletion",
      "1\n2\n3\n4\n",
      "0\n1\n2\n3\n4\n",
      "1\n2\n3\n",
      "0\n1\n2\n3\n",
    ],
    [
      "Windows line endings",
      "1\r\n2\r\n3\r\n",
      "a\r\n2\r\n3\r\n",
      "1\r\n2\r\nb\r\n",
      "a\r\n2\r\nb\r\n",
    ],
    ["a missing last line ending", "1\n2\n3", "a\n2\n3", "1\n2\nb", "a\n2\nb"],
  ])("merges %s", (_, base, mine, theirs, merged) => {
    expect(mergeText(base, mine, theirs)).toBe(merged);
    expect(mergeText(base, theirs, mine)).toBe(merged);
  });

  it.each([
    ["the same line", "1\n2\n3\n", "1\na\n3\n", "1\nb\n3\n"],
    ["neighbouring lines", "1\n2\n3\n", "a\n2\n3\n", "1\nb\n3\n"],
    ["two insertions in one place", "1\n2\n", "1\na\n2\n", "1\nb\n2\n"],
    ["a change in a deleted part", "1\n2\n3\n", "1\n", "1\n2\nb\n"],
    ["everything", "", "a\n", "b\n"],
  ])("leaves %s to the person", (_, base, mine, theirs) => {
    expect(mergeText(base, mine, theirs)).toBeUndefined();
    expect(mergeText(base, theirs, mine)).toBeUndefined();
  });

  it("gives the same result when it is repeated after an interruption", () => {
    const base = "1\n2\n3\n4\n5\n";
    const theirs = "1\n2\n3\n4\nb\n";
    const merged = mergeText(base, "a\n2\n3\n4\n5\n", theirs)!;
    expect(mergeText(base, merged, theirs)).toBe(merged);
  });
});

describe("decodeText", () => {
  it("only takes valid text", () => {
    expect(decodeText(Buffer.from("\ufeffü\n"))).toBe("\ufeffü\n");
    expect(decodeText(Buffer.from([0x61, 0]))).toBeUndefined();
    expect(decodeText(Buffer.from([0xff, 0xfe, 0x61]))).toBeUndefined();
  });
});

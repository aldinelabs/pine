import { describe, expect, it } from "vitest";
import {
  isBigReleaseBehind,
  needsUpdateForRemote,
} from "../remoteCompatibility";

describe("isBigReleaseBehind", () => {
  it.each([
    ["0.28.4", "0.29.0", true],
    ["0.29.0", "0.29.9", false],
    ["0.30.0", "0.29.0", false],
    ["0.30.0-beta.1", "0.30.0", false],
    ["0.40.0", "1.0.0", true],
    ["1.0.0", "0.40.0", false],
    ["0.29.0", "unknown", false],
  ])("%s against %s is %s", (version, other, behind) => {
    expect(isBigReleaseBehind(version, other)).toBe(behind);
  });
});

describe("needsUpdateForRemote", () => {
  it("waits for a release that can be installed", () => {
    const versions = { installed: "0.29.0", page: "0.30.0" };
    expect(needsUpdateForRemote({ ...versions, released: "0.29.0" })).toBe(
      false,
    );
    expect(needsUpdateForRemote({ ...versions, released: "0.30.0" })).toBe(
      true,
    );
  });

  it("does not lapse while the page moves on to another release", () => {
    expect(
      needsUpdateForRemote({
        installed: "0.28.0",
        page: "0.30.0",
        released: "0.29.0",
      }),
    ).toBe(true);
  });

  it("leaves a Pine newer than the page alone", () => {
    expect(
      needsUpdateForRemote({
        installed: "0.30.0",
        page: "0.29.0",
        released: "0.30.0",
      }),
    ).toBe(false);
  });
});

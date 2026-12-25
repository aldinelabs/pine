import { describe, expect, it } from "vitest";
import { deltaBases } from "../deltas";

describe("patch bases", () => {
  it("takes the newest releases before the new version", () => {
    const release = (tag_name: string, draft = false) => ({ draft, tag_name });
    expect(
      deltaBases(
        [
          release("v0.9.0"),
          release("v0.10.0"),
          release("v0.11.0"),
          release("v0.10.0-rc.1"),
          release("v0.10.1", true),
          release("nightly"),
        ],
        "0.11.0",
        2,
      ),
    ).toEqual([
      { tag: "v0.10.0", version: "0.10.0" },
      { tag: "v0.10.0-rc.1", version: "0.10.0-rc.1" },
    ]);
  });
});

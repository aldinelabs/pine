import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { askingDevice, AskingDevices } from "../askingDevices";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-asking-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("askingDevice", () => {
  it("reads the id and the encoded name", () => {
    expect(
      askingDevice({ id: "BG_a-1", name: encodeURIComponent("小王的 Mac") }),
    ).toEqual({ id: "BG_a-1", name: "小王的 Mac" });
  });

  it("does without a name that cannot be read, but not without an id", () => {
    expect(askingDevice({ id: "a", name: "%E0%A4%A" })).toEqual({
      id: "a",
      name: "",
    });
    expect(askingDevice({ id: undefined, name: "Mac" })).toBeUndefined();
    expect(askingDevice({ id: "a/../b", name: "Mac" })).toBeUndefined();
  });
});

describe("AskingDevices", () => {
  it("remembers who asked, with the latest name", async () => {
    const file = path.join(root, "devices.json");
    const devices = new AskingDevices(file);
    devices.saw({ id: "a", name: "Mac" }, 1);
    devices.saw({ id: "b", name: "PC" }, 2);
    devices.saw({ id: "a", name: "" }, 3);
    devices.saw({ id: "a", name: "New Mac" }, 4);
    await devices.settled();
    const again = new AskingDevices(file);
    await again.load();
    expect(again.list()).toEqual([
      { id: "a", name: "New Mac", firstSeenAt: 1, lastSeenAt: 4 },
      { id: "b", name: "PC", firstSeenAt: 2, lastSeenAt: 2 },
    ]);
  });
});

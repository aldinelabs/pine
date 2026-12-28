import { beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsSync, type SettingsSyncState } from "../settingsSync";
import { FakeCloud, fakeCipher, FakeSource } from "./fakes";

let cloud: FakeCloud;
let clock: number;

function device(id: string, now: () => number = () => clock) {
  const source = new FakeSource();
  const state: SettingsSyncState = { items: {} };
  const onApplied = vi.fn();
  const cipher = fakeCipher("key-1");
  const sync = new SettingsSync({
    deviceId: id,
    service: cloud.connect(),
    source,
    cipherFor: (keyId) =>
      Promise.resolve(!keyId || keyId === "key-1" ? cipher : undefined),
    state,
    save: () => Promise.resolve(),
    onApplied,
    now,
  });
  return { source, state, sync, onApplied };
}

beforeEach(() => {
  cloud = new FakeCloud();
  clock = 1_000;
});

describe("SettingsSync", () => {
  it("brings a change to another device and does not send it back", async () => {
    const mac = device("mac");
    const pc = device("pc");
    mac.source.values.set("a", "dark");
    await mac.sync.begin("account");
    await pc.sync.begin("account");
    expect(pc.source.values.get("a")).toBe("dark");
    expect(pc.onApplied).toHaveBeenCalledWith(["a"]);

    const { uploads } = cloud;
    await pc.sync.sync();
    await mac.sync.sync();
    expect(cloud.uploads).toBe(uploads);
    expect(mac.onApplied).not.toHaveBeenCalled();
  });

  it("goes back to the default on every device", async () => {
    const mac = device("mac");
    const pc = device("pc");
    mac.source.values.set("a", "dark");
    await mac.sync.begin("account");
    await pc.sync.begin("account");
    clock += 1;
    pc.source.values.delete("a");
    await pc.sync.sync();
    await mac.sync.sync();
    expect(mac.source.values.has("a")).toBe(false);
  });

  it("lets the later change win, by when it was made and not when it was sent", async () => {
    const mac = device("mac");
    const pc = device("pc");
    await mac.sync.begin("account");
    await pc.sync.begin("account");
    clock = 2_000;
    mac.source.values.set("a", "early");
    await mac.sync.noteChanges();
    clock = 3_000;
    pc.source.values.set("a", "late");
    await pc.sync.sync();
    clock = 4_000;
    await mac.sync.sync();
    expect(mac.source.values.get("a")).toBe("late");
    await pc.sync.sync();
    expect(pc.source.values.get("a")).toBe("late");
  });

  it("counts a change after what it replaces even when the clock is behind", async () => {
    const mac = device("mac");
    const pc = device("pc", () => 5);
    mac.source.values.set("a", "dark");
    await mac.sync.begin("account");
    await pc.sync.begin("account");
    pc.source.values.set("a", "light");
    await pc.sync.sync();
    await mac.sync.sync();
    expect(mac.source.values.get("a")).toBe("light");
  });

  it("asks only when both have chosen something different", async () => {
    const mac = device("mac");
    const pc = device("pc");
    mac.source.values.set("a", "dark").set("b", 1);
    await mac.sync.begin("account");
    expect(await pc.sync.compare()).toBeUndefined();
    pc.source.values.set("a", "dark").set("c", true);
    expect(await pc.sync.compare()).toBeUndefined();
    pc.source.values.set("b", 2);
    expect(await pc.sync.compare()).toEqual({
      differing: ["b"],
      accountChangedAt: 1_000,
    });
  });

  it("keeps the settings of the device when that was chosen", async () => {
    const mac = device("mac");
    const pc = device("pc");
    mac.source.values.set("a", "dark").set("b", 1);
    await mac.sync.begin("account");
    clock += 1;
    pc.source.values.set("a", "light").set("c", true);
    await pc.sync.begin("device");
    await mac.sync.sync();
    expect(Object.fromEntries(mac.source.values)).toEqual({
      a: "light",
      c: true,
    });
  });

  it("holds a value this device cannot use without changing either side", async () => {
    const mac = device("mac");
    const pc = device("pc");
    mac.source.values.set("a", { modelId: "new" });
    await mac.sync.begin("account");
    pc.source.values.set("a", { modelId: "old" });
    pc.source.refused.add("a");
    await pc.sync.begin("account");
    const { uploads } = cloud;
    await pc.sync.sync();
    expect(pc.source.values.get("a")).toEqual({ modelId: "old" });
    expect(cloud.uploads).toBe(uploads);

    pc.source.refused.clear();
    await pc.sync.sync();
    expect(pc.source.values.get("a")).toEqual({ modelId: "new" });
  });

  it("leaves items it does not know or cannot open", async () => {
    const pc = device("pc");
    const other = { changedAt: 1, deviceId: "x", keyId: "key-9" };
    cloud.settings.items = {
      a: { ...other, value: "?" },
      future: { ...other, value: "?" },
    };
    await pc.sync.begin("account");
    expect(pc.source.values.size).toBe(0);
    expect(cloud.settings.items.future.value).toBe("?");
    clock += 1;
    pc.source.values.set("a", "mine");
    await pc.sync.sync();
    expect(cloud.settings.items.a.keyId).toBe("key-1");
  });

  it("sends the setting names' values sealed for their own place", async () => {
    const mac = device("mac");
    mac.source.values.set("a", "secret nickname");
    await mac.sync.begin("account");
    expect(cloud.settings.items.a.value).toContain("setting/a");
    expect(cloud.settings.items.a.value).not.toContain("nickname");
  });
});

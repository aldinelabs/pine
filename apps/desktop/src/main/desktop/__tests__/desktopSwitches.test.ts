import { beforeEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  windows: [] as { isDestroyed(): boolean; webContents: { send: unknown } }[],
}));
vi.mock("electron", () => ({
  BrowserWindow: { getAllWindows: () => electron.windows },
  ipcMain: {
    handle: (channel: string, handler: (...args: unknown[]) => unknown) =>
      electron.handlers.set(channel, handler),
  },
}));

import {
  DESKTOP_SWITCH_CHANGED_CHANNEL,
  GET_DESKTOP_SWITCH_CHANNEL,
  SET_DESKTOP_SWITCH_CHANNEL,
} from "../../../shared/desktopSwitches";
import { DesktopSwitches } from "../desktopSwitches";

const name = "quickComposerCapture";

describe("the desktop switches", () => {
  const write = vi.fn(() => Promise.resolve());
  const applied = vi.fn();
  let switches: DesktopSwitches;
  const invoke = (channel: string, request?: unknown) =>
    Promise.resolve().then(() => electron.handlers.get(channel)?.({}, request));

  beforeEach(() => {
    write.mockReset().mockResolvedValue(undefined);
    applied.mockReset();
    electron.windows.length = 0;
    switches = new DesktopSwitches(write, applied);
    switches.registerIpc();
  });

  it("are on unless saved as off", () => {
    expect(switches.isOn(name)).toBe(true);
    switches.start({});
    expect(switches.isOn(name)).toBe(true);
    switches.start({ [name]: false });
    expect(switches.isOn(name)).toBe(false);
  });

  it("save a change, apply it and tell every open window", async () => {
    const send = vi.fn();
    const closed = vi.fn();
    electron.windows.push(
      { isDestroyed: () => false, webContents: { send } },
      { isDestroyed: () => true, webContents: { send: closed } },
    );
    const state = { name, enabled: false };
    await expect(invoke(SET_DESKTOP_SWITCH_CHANNEL, state)).resolves.toBe(
      false,
    );
    expect(write).toHaveBeenCalledWith(state);
    expect(applied).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith(DESKTOP_SWITCH_CHANGED_CHANNEL, state);
    expect(closed).not.toHaveBeenCalled();
    await expect(invoke(GET_DESKTOP_SWITCH_CHANNEL, name)).resolves.toBe(false);

    await invoke(SET_DESKTOP_SWITCH_CHANNEL, { name, enabled: true });
    expect(switches.isOn(name)).toBe(true);
  });

  it("stay as they are when saving fails", async () => {
    write.mockRejectedValue(new Error("disk full"));
    await expect(
      invoke(SET_DESKTOP_SWITCH_CHANNEL, { name, enabled: false }),
    ).rejects.toThrow("disk full");
    expect(applied).not.toHaveBeenCalled();
    expect(switches.isOn(name)).toBe(true);
  });

  it("reject unknown names and values", async () => {
    await expect(invoke(GET_DESKTOP_SWITCH_CHANNEL, "other")).rejects.toThrow();
    await expect(
      invoke(SET_DESKTOP_SWITCH_CHANNEL, { name, enabled: "off" }),
    ).rejects.toThrow();
    expect(write).not.toHaveBeenCalled();
  });
});

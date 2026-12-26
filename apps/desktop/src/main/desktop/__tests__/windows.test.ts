// @vitest-environment node
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DesktopWindows } from "../windows";

const electron = vi.hoisted(() => ({
  appendSwitch: vi.fn(),
  createWindow: vi.fn(),
}));

vi.mock("electron", () => ({
  app: { commandLine: { appendSwitch: electron.appendSwitch } },
  BrowserWindow: class {
    constructor() {
      return electron.createWindow() as object;
    }
  },
  ipcMain: { handle: vi.fn(), on: vi.fn() },
  nativeTheme: { shouldUseDarkColors: false },
}));

function openWindow(platform: NodeJS.Platform) {
  vi.spyOn(process, "platform", "get").mockReturnValue(platform);
  const setBackgroundThrottling = vi.fn();
  const window = Object.assign(new EventEmitter(), {
    isDestroyed: () => false,
    loadFile: vi.fn(() => Promise.resolve()),
    webContents: Object.assign(new EventEmitter(), {
      id: 1,
      setBackgroundThrottling,
      setWindowOpenHandler: vi.fn(),
    }),
  });
  electron.createWindow.mockReturnValue(window);
  const focused = vi.fn();
  new DesktopWindows({
    iconPath: "/icon.png",
    record: vi.fn(),
    focused,
    destroyed: vi.fn(),
  }).create();
  return { window, focused, setBackgroundThrottling };
}

beforeEach(() => {
  vi.stubGlobal("MAIN_WINDOW_VITE_DEV_SERVER_URL", undefined);
  vi.stubGlobal("MAIN_WINDOW_VITE_NAME", "main_window");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps the window in use drawing on macOS, and lets the others rest", () => {
  const { window, focused, setBackgroundThrottling } = openWindow("darwin");
  // Nothing keeps a window that is not in use drawing.
  expect(electron.appendSwitch).not.toHaveBeenCalled();
  expect(setBackgroundThrottling).not.toHaveBeenCalled();

  window.emit("focus");
  expect(setBackgroundThrottling).toHaveBeenLastCalledWith(false);
  expect(focused).toHaveBeenCalledOnce();

  window.emit("blur");
  expect(setBackgroundThrottling).toHaveBeenLastCalledWith(true);
});

it("leaves drawing to Chromium on other systems", () => {
  const { window, focused, setBackgroundThrottling } = openWindow("win32");
  window.emit("focus");
  window.emit("blur");
  expect(setBackgroundThrottling).not.toHaveBeenCalled();
  expect(focused).toHaveBeenCalledOnce();
});

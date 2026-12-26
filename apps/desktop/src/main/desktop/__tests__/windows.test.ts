// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DesktopWindows } from "../windows";

const { appendSwitch } = vi.hoisted(() => ({ appendSwitch: vi.fn() }));

vi.mock("electron", () => ({
  app: { commandLine: { appendSwitch } },
  BrowserWindow: vi.fn(),
  ipcMain: { handle: vi.fn(), on: vi.fn() },
  nativeTheme: {},
}));

const electronProcess = process as { getSystemVersion?: () => string };

function startOn(platform: NodeJS.Platform, systemVersion: string): void {
  vi.spyOn(process, "platform", "get").mockReturnValue(platform);
  electronProcess.getSystemVersion = () => systemVersion;
  new DesktopWindows({
    iconPath: "/icon.png",
    record: vi.fn(),
    focused: vi.fn(),
    destroyed: vi.fn(),
  });
}

beforeEach(() => appendSwitch.mockClear());
afterEach(() => {
  vi.restoreAllMocks();
  delete electronProcess.getSystemVersion;
});

it.each(["13.3", "14.7.1", "15.6"])(
  "keeps a window drawing when one on another desktop has its size (macOS %s)",
  (version) => {
    startOn("darwin", version);
    expect(appendSwitch).toHaveBeenCalledExactlyOnceWith(
      "disable-backgrounding-occluded-windows",
    );
  },
);

it.each([
  ["darwin", "12.7.6"],
  ["darwin", "13.2.1"],
  ["darwin", "26.0"],
  ["darwin", "27.0.1"],
  ["win32", "10.0.26100"],
  ["linux", "6.8.0"],
] as const)(
  "lets covered windows rest where they are told apart (%s %s)",
  (platform, version) => {
    startOn(platform, version);
    expect(appendSwitch).not.toHaveBeenCalled();
  },
);

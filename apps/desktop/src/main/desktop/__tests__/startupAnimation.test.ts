// @vitest-environment node
import { EventEmitter } from "node:events";
import type { BrowserWindow, Rectangle } from "electron";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({
  createWindow: vi.fn<(options: Record<string, unknown>) => object>(),
  reducedMotion: false,
}));

const workArea = { x: 0, y: 30, width: 1920, height: 1050 };

vi.mock("electron", () => ({
  BrowserWindow: class {
    constructor(options: Record<string, unknown>) {
      return electron.createWindow(options);
    }
  },
  ipcMain: { handle: vi.fn(), on: vi.fn() },
  nativeTheme: { shouldUseDarkColors: true },
  screen: {
    getPrimaryDisplay: () => ({
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea,
    }),
    getDisplayMatching: () => ({ workArea }),
  },
  systemPreferences: {
    getAnimationSettings: () => ({
      prefersReducedMotion: electron.reducedMotion,
    }),
  },
}));

const setWindowAnimates = vi.hoisted(() => vi.fn());
vi.mock("../../sidebarGlass", () => ({
  hideSidebarGlass: vi.fn(),
  isSidebarGlassSupported: () => false,
  setWindowAnimates,
  showSidebarGlass: vi.fn(),
}));

import {
  centeredOrigin,
  StartupAnimation,
  startupWindowBounds,
} from "../startupAnimation";
import { showWindow } from "../windowFade";
import { DesktopWindows } from "../windows";

function fakeWindow(initial: Partial<Rectangle> = {}) {
  let bounds = { x: 0, y: 0, width: 0, height: 0, ...initial };
  let visible = false;
  let destroyed = false;
  const window = Object.assign(new EventEmitter(), {
    options: {},
    opacity: 1,
    executed: [] as string[],
    failsToPlay: false,
    isDestroyed: () => destroyed,
    isVisible: () => visible,
    show: vi.fn(() => {
      visible = true;
      window.emit("show");
    }),
    showInactive: vi.fn(() => (visible = true)),
    hide: vi.fn(() => (visible = false)),
    destroy: vi.fn(() => {
      destroyed = true;
      visible = false;
      window.emit("closed");
    }),
    moveTop: vi.fn(),
    setIgnoreMouseEvents: vi.fn(),
    setOpacity: vi.fn((opacity: number) => (window.opacity = opacity)),
    getBounds: () => bounds,
    getContentBounds: () => bounds,
    getNativeWindowHandle: () => Buffer.alloc(8),
    setBounds: vi.fn((next: Partial<Rectangle>) => {
      bounds = { ...bounds, ...next };
      window.emit("resize");
    }),
    setPosition: vi.fn((x: number, y: number) => {
      bounds = { ...bounds, x, y };
      window.emit("move");
    }),
    loadURL: vi.fn(() => Promise.resolve()),
    loadFile: vi.fn(() => Promise.resolve()),
    webContents: Object.assign(new EventEmitter(), {
      id: 1,
      setWindowOpenHandler: vi.fn(),
      setBackgroundThrottling: vi.fn(),
      executeJavaScript: vi.fn((source: string): Promise<unknown> => {
        window.executed.push(source);
        if (source.includes("getComputedStyle"))
          return Promise.resolve("oklch(0.985 0 0)");
        if (!source.includes("requestAnimationFrame"))
          return Promise.resolve(undefined);
        return window.failsToPlay
          ? Promise.reject(new Error("no page"))
          : Promise.resolve(Date.now());
      }),
    }),
  });
  return window;
}

type FakeWindow = ReturnType<typeof fakeWindow>;

function windowsWith(options = {}) {
  return new DesktopWindows({
    iconPath: "/icon.png",
    record: vi.fn(),
    focused: vi.fn(),
    destroyed: vi.fn(),
    ...options,
  });
}

let created: FakeWindow[];

function setPlatform(platform: NodeJS.Platform): void {
  vi.spyOn(process, "platform", "get").mockReturnValue(platform);
}

/** Starts Pine up to its main window existing, still loading. */
function startPine({ enabled = true } = {}) {
  const startup = new StartupAnimation();
  const plays = startup.start(enabled);
  const logo = plays ? created[0] : undefined;
  windowsWith().create(plays ? { startup } : {});
  const main = created.at(-1)!;
  return { startup, plays, logo, main };
}

async function pass(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("MAIN_WINDOW_VITE_DEV_SERVER_URL", undefined);
  vi.stubGlobal("MAIN_WINDOW_VITE_NAME", "main_window");
  electron.reducedMotion = false;
  created = [];
  electron.createWindow.mockImplementation((options) => {
    const window = fakeWindow(options);
    window.options = options;
    created.push(window);
    return window;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each(["darwin", "win32"] as const)(
  "a cold start on %s",
  (platform) => {
    beforeEach(() => setPlatform(platform));

    it("joins the logo, then fades the window in behind it", async () => {
      const { startup, logo, main } = startPine();
      expect(logo!.options).toMatchObject({
        transparent: true,
        frame: false,
        focusable: false,
        show: false,
      });
      expect(logo!.setIgnoreMouseEvents).toHaveBeenCalledWith(true);
      // The window loads while the logo plays.
      expect(main.loadFile).toHaveBeenCalledOnce();
      const windowIn = startup.whenIn(main.webContents as never);

      logo!.emit("ready-to-show");
      await pass(0);
      expect(logo!.showInactive).toHaveBeenCalledOnce();
      await pass(300);
      main.emit("ready-to-show");
      // 72% of 900 ms, and 250 ms of rest.
      await pass(597);
      expect(main.show).not.toHaveBeenCalled();
      await pass(1);
      expect(main.show).toHaveBeenCalledOnce();
      expect(main.opacity).toBe(0);
      expect(logo!.moveTop).toHaveBeenCalled();
      expect(logo!.isDestroyed()).toBe(false);

      await pass(130);
      expect(main.opacity).toBeGreaterThan(0.3);
      expect(main.opacity).toBeLessThan(0.7);
      expect(logo!.executed.at(-1)).toContain("oklch(0.985 0 0)");
      await pass(150);
      expect(main.opacity).toBe(1);
      expect(logo!.isDestroyed()).toBe(true);
      await expect(windowIn).resolves.toBe(true);
      // A reload of the page has nothing to wait for.
      await expect(startup.whenIn(main.webContents as never)).resolves.toBe(
        false,
      );
    });

    it("keeps the logo until a slow window is ready, then shows it at once", async () => {
      const { logo, main } = startPine();
      logo!.emit("ready-to-show");
      await pass(4000);
      expect(logo!.isVisible()).toBe(true);
      main.emit("ready-to-show");
      await pass(0);
      expect(main.show).toHaveBeenCalledOnce();
      await pass(300);
      expect(main.opacity).toBe(1);
      expect(logo!.isDestroyed()).toBe(true);
    });

    it("takes the logo away when no window ever comes", async () => {
      const { logo } = startPine();
      logo!.emit("ready-to-show");
      await pass(30_000);
      expect(logo!.isVisible()).toBe(false);
    });

    it("only fades with reduced motion", async () => {
      electron.reducedMotion = true;
      const { plays, main } = startPine();
      expect(plays).toBe(false);
      expect(created).toHaveLength(1);
      main.emit("ready-to-show");
      expect(main.show).toHaveBeenCalledOnce();
      expect(main.opacity).toBe(0);
      await pass(300);
      expect(main.opacity).toBe(1);
    });

    it("only fades when the user turned the animation off", async () => {
      const { startup, plays, main } = startPine({ enabled: false });
      expect(plays).toBe(false);
      expect(created).toHaveLength(1);
      expect(main.options).not.toHaveProperty(
        "webPreferences.additionalArguments",
      );
      main.emit("ready-to-show");
      expect(main.show).toHaveBeenCalledOnce();
      await pass(300);
      expect(main.opacity).toBe(1);
      await expect(startup.whenIn(main.webContents as never)).resolves.toBe(
        false,
      );
    });

    it("shows the window as soon as it is ready when the logo is late", async () => {
      const { startup, logo, main } = startPine();
      const windowIn = startup.whenIn(main.webContents as never);
      main.emit("ready-to-show");
      expect(main.show).toHaveBeenCalledOnce();
      await pass(300);
      expect(main.opacity).toBe(1);
      expect(logo!.isDestroyed()).toBe(true);
      await expect(windowIn).resolves.toBe(false);
    });

    it("goes on without a logo that cannot be created", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      electron.createWindow.mockImplementationOnce(() => {
        throw new Error("no window");
      });
      const startup = new StartupAnimation();
      expect(startup.start(true)).toBe(true);
      windowsWith().create({ startup });
      created[0].emit("ready-to-show");
      await pass(300);
      expect(created[0].show).toHaveBeenCalledOnce();
      expect(created[0].opacity).toBe(1);
    });

    it("shows the window when the system's animation cannot be changed", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      setWindowAnimates.mockImplementation(() => {
        throw new Error("no addon");
      });
      const { main } = startPine();
      main.emit("ready-to-show");
      await pass(300);
      expect(main.show).toHaveBeenCalledOnce();
      expect(main.opacity).toBe(1);
      setWindowAnimates.mockReset();
    });

    it("goes on without a logo whose page fails or crashes", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const failing = startPine();
      failing.logo!.failsToPlay = true;
      failing.logo!.emit("ready-to-show");
      await pass(0);
      expect(failing.logo!.isDestroyed()).toBe(true);
      failing.main.emit("ready-to-show");
      await pass(300);
      expect(failing.main.opacity).toBe(1);

      created = [];
      const crashing = startPine();
      crashing.logo!.emit("ready-to-show");
      await pass(100);
      crashing.main.emit("ready-to-show");
      expect(crashing.main.show).not.toHaveBeenCalled();
      crashing.logo!.webContents.emit(
        "render-process-gone",
        {},
        { reason: "crashed" },
      );
      expect(crashing.main.show).toHaveBeenCalledOnce();
      await pass(300);
      expect(crashing.main.opacity).toBe(1);
    });

    it("only hides a failed logo while it is the one window there is", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const startup = new StartupAnimation();
      startup.start(true);
      const logo = created[0];
      logo.failsToPlay = true;
      logo.emit("ready-to-show");
      await pass(0);
      // Closing it would quit Pine on Windows.
      expect(logo.isDestroyed()).toBe(false);
      expect(logo.isVisible()).toBe(false);
      expect(startup.owns(logo as unknown as BrowserWindow)).toBe(true);
      const ownedAtClose: boolean[] = [];
      logo.once("closed", () =>
        ownedAtClose.push(startup.owns(logo as unknown as BrowserWindow)),
      );
      windowsWith().create({ startup });
      expect(logo.isDestroyed()).toBe(true);
      expect(ownedAtClose).toEqual([true]);
    });

    it("stops when the window is brought forward early", async () => {
      const { startup, logo, main } = startPine();
      const windowIn = startup.whenIn(main.webContents as never);
      logo!.emit("ready-to-show");
      await pass(100);
      main.show();
      expect(logo!.isDestroyed()).toBe(true);
      main.emit("ready-to-show");
      await pass(2000);
      expect(main.show).toHaveBeenCalledOnce();
      expect(main.setOpacity).not.toHaveBeenCalled();
      await expect(windowIn).resolves.toBe(false);
    });

    it("brings a window that took another width back behind the logo", async () => {
      const { logo, main } = startPine();
      logo!.emit("ready-to-show");
      await pass(0);
      const { x, width } = logo!.getBounds();
      main.setBounds({ width: 1521 });
      main.emit("ready-to-show");
      await pass(898);
      const window = main.getBounds();
      // An odd width leaves half a pixel, which the page makes up for.
      expect(Math.abs(window.x + window.width / 2 - (x + width / 2))).toBe(0.5);
      expect(logo!.executed.some((source) => source.includes('"x":0.5'))).toBe(
        true,
      );
      // One that moves while it fades takes the logo with it.
      main.setBounds({ x: 100, width: 1200 });
      expect(logo!.getBounds()).toMatchObject({
        x: 100 + 600 - 120,
        width: 240,
      });
    });
  },
);

describe("without the animation", () => {
  it("shows the window as before on Linux", () => {
    setPlatform("linux");
    const { plays, main } = startPine();
    expect(plays).toBe(false);
    expect(created).toHaveLength(1);
    main.emit("ready-to-show");
    expect(main.show).toHaveBeenCalledOnce();
    expect(main.setOpacity).not.toHaveBeenCalled();
  });

  it("shows nothing in a smoke test or for the quick composer", () => {
    setPlatform("darwin");
    const smokeTestReady = vi.fn();
    windowsWith({ smokeTestReady }).create();
    windowsWith().create({ quickComposerHandoff: true });
    for (const window of created) {
      window.emit("ready-to-show");
      expect(window.show).not.toHaveBeenCalled();
    }
    expect(smokeTestReady).toHaveBeenCalledOnce();
  });

  it("fades windows opened later in, and leaves visible ones alone", async () => {
    setPlatform("darwin");
    const window = fakeWindow();
    showWindow(window as unknown as BrowserWindow);
    expect(window.opacity).toBe(0);
    await pass(300);
    expect(window.opacity).toBe(1);
    window.setOpacity.mockClear();
    showWindow(window as unknown as BrowserWindow);
    expect(window.setOpacity).not.toHaveBeenCalled();
  });
});

describe("placing the first window", () => {
  const display = { bounds: { x: 0, y: 0, width: 1440, height: 900 } };

  it("centres it on the screen, inside the work area", () => {
    expect(
      startupWindowBounds(
        { ...display, workArea: { x: 0, y: 37, width: 1440, height: 863 } },
        "darwin",
      ),
    ).toEqual({ x: 160, y: 37, width: 1120, height: 840 });
    expect(
      startupWindowBounds(
        { ...display, workArea: { x: 0, y: 0, width: 1440, height: 860 } },
        "win32",
      ),
    ).toEqual({ x: 160, y: 10, width: 1120, height: 840 });
  });

  it("shrinks it to a small screen", () => {
    expect(
      startupWindowBounds(
        { ...display, workArea: { x: 0, y: 25, width: 1000, height: 700 } },
        "darwin",
      ),
    ).toEqual({ x: 0, y: 25, width: 1000, height: 700 });
  });

  it("never pushes a window out of the work area to centre it", () => {
    const area = { x: 0, y: 0, width: 1440, height: 900 };
    const bounds = { x: 160, y: 30, width: 1400, height: 840 };
    expect(centeredOrigin(bounds, bounds, { x: 720, y: 450 }, area)).toEqual({
      x: 20,
      y: 30,
    });
    expect(centeredOrigin(bounds, bounds, { x: 100, y: 450 }, area)).toEqual({
      x: 0,
      y: 30,
    });
  });
});

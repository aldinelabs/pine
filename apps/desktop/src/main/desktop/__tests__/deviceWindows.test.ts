// @vitest-environment node
import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEVICE_LINK_PROBLEMS,
  type DeviceLinkProblem,
  type DeviceLinkText,
  type DeviceWindowTexts,
} from "../../../shared/deviceLinks";
import type { CloudStatus } from "../../../shared/pineCloud";
import type { DeviceLinkState } from "../../remote/deviceLink";
import type { DeviceLinks } from "../../remote/deviceLinks";
import { DEVICE_ORIGIN } from "../../../shared/deviceLinks";
import { DeviceWindows } from "../deviceWindows";

type Handler = (request: Request) => Promise<Response> | Response;

const electron = vi.hoisted(() => ({
  windows: [] as unknown[],
  options: [] as Array<Record<string, unknown>>,
  sessions: new Map<string, unknown>(),
  openExternal: vi.fn(() => Promise.resolve()),
}));

class FakeSession {
  handlers = new Map<string, Handler>();
  protocol = {
    handle: (scheme: string, handler: Handler) =>
      this.handlers.set(scheme, handler),
  };
  permission?: (
    contents: unknown,
    permission: string,
    done: (allowed: boolean) => void,
  ) => void;
  setPermissionRequestHandler = (handler: FakeSession["permission"]) =>
    (this.permission = handler);
  setPermissionCheckHandler = vi.fn();
  beforeRequest?: (
    details: { url: string },
    done: (result: { cancel?: boolean }) => void,
  ) => void;
  webRequest = {
    onBeforeRequest: (handler: FakeSession["beforeRequest"]) =>
      (this.beforeRequest = handler),
  };
  clearStorageData = vi.fn(() => Promise.resolve());
}

class FakeWindow extends EventEmitter {
  url = "";
  openHandler!: (details: { url: string }) => { action: string };
  webContents = Object.assign(new EventEmitter(), {
    getURL: () => this.url,
    setWebRTCIPHandlingPolicy: vi.fn(),
    setWindowOpenHandler: (handler: FakeWindow["openHandler"]) =>
      (this.openHandler = handler),
    downloadURL: vi.fn(),
  });
  loadURL = vi.fn((url: string) => {
    this.url = url;
    return Promise.resolve();
  });
  isDestroyed = () => false;
  isMinimized = () => false;
  show = vi.fn();
  focus = vi.fn();
  setTitle = vi.fn();
  close = () => this.emit("closed");
}

vi.mock("electron", () => ({
  BrowserWindow: class {
    constructor(options: Record<string, unknown>) {
      const window = new FakeWindow();
      electron.windows.push(window);
      electron.options.push(options);
      return window;
    }
  },
  ipcMain: { handle: vi.fn() },
  nativeTheme: { shouldUseDarkColors: false },
  shell: { openExternal: electron.openExternal },
  session: {
    fromPartition: (name: string) => {
      const known = electron.sessions.get(name) ?? new FakeSession();
      electron.sessions.set(name, known);
      return known;
    },
  },
}));

const text = (title: string): DeviceLinkText => ({
  title,
  description: `${title}.`,
});
const texts: DeviceWindowTexts = {
  locale: "en-US",
  retry: "Try again",
  connecting: text("Connecting"),
  confirming: text("Allow <it> there"),
  problems: Object.fromEntries(
    DEVICE_LINK_PROBLEMS.map((problem) => [problem, text(problem)]),
  ) as Record<DeviceLinkProblem, DeviceLinkText>,
};

let set: (state: DeviceLinkState) => void;
let link: {
  state: DeviceLinkState;
  connect: ReturnType<typeof vi.fn>;
  handle: ReturnType<typeof vi.fn>;
  use: ReturnType<typeof vi.fn>;
  cloud?: CloudStatus;
};
const disconnect = vi.fn();
let devices: DeviceWindows;

beforeEach(() => {
  electron.windows.length = 0;
  electron.options.length = 0;
  electron.sessions.clear();
  electron.openExternal.mockClear();
  disconnect.mockClear();
  link = {
    state: { state: "connecting" },
    connect: vi.fn(),
    handle: vi.fn(() => Promise.resolve(new Response("pine"))),
    use: vi.fn(),
  };
  devices = new DeviceWindows({
    links: () =>
      ({
        connect: (_id: string, onState: typeof set) => {
          set = (state) => {
            link.state = state;
            onState(state);
          };
          return link;
        },
        disconnect,
      }) as unknown as DeviceLinks,
    scope: () => "/data",
    iconPath: "/icon.png",
  });
});

function show() {
  devices.show({ id: "desk", name: "Desk", texts });
  return {
    window: electron.windows[0] as FakeWindow,
    session: [...electron.sessions.values()][0] as FakeSession,
  };
}

const get = (session: FakeSession, url: string) =>
  session.handlers.get(new URL(url).protocol.slice(0, -1))!(new Request(url));

describe("a device's window", () => {
  it("has a session of its own and nothing of this Pine's", () => {
    show();
    const { webPreferences } = electron.options[0] as {
      webPreferences: Record<string, unknown>;
    };
    expect(webPreferences).toMatchObject({
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    });
    expect(webPreferences).not.toHaveProperty("preload");
    expect(webPreferences.partition).toMatch(/^persist:pine-device-/);
  });

  it("shows how it stands, then the device's Pine", async () => {
    const { window, session } = show();
    const status = async () => (await get(session, window.url)).text();
    expect(await status()).toContain("Connecting");
    set({ state: "confirming", code: "012345" });
    const confirming = await status();
    expect(confirming).toContain("012 345");
    expect(confirming).toContain("Allow &#60;it&#62; there");
    expect(link.handle).not.toHaveBeenCalled();

    set({ state: "connected" });
    expect(window.url).toBe(`${DEVICE_ORIGIN}/`);
    expect(await status()).toBe("pine");
  });

  it("keeps the page while the connection comes back, and returns to it", () => {
    const { window } = show();
    set({ state: "connected" });
    window.url = `${DEVICE_ORIGIN}/#/session/1`;
    window.loadURL.mockClear();
    set({ state: "reconnecting" });
    set({ state: "connected" });
    expect(window.loadURL).not.toHaveBeenCalled();
    set({ state: "failed", problem: "offline" });
    expect(window.url).toContain("/.pine-link/status");
    set({ state: "connected" });
    expect(window.url).toBe(`${DEVICE_ORIGIN}/#/session/1`);
  });

  it("tries again from the page's link, or when it is opened again", () => {
    const { window } = show();
    set({ state: "failed", problem: "declined" });
    const event = {
      url: `${DEVICE_ORIGIN}/.pine-link/retry`,
      preventDefault: vi.fn(),
    };
    window.webContents.emit("will-navigate", event);
    expect(event.preventDefault).toHaveBeenCalled();
    show();
    expect(link.connect).toHaveBeenCalledTimes(2);
    expect(electron.windows).toHaveLength(1);
    expect(window.focus).toHaveBeenCalled();
  });

  it("reaches no other site", async () => {
    const { window, session } = show();
    set({ state: "connected" });
    for (const url of ["https://example.com/", "http://127.0.0.1:9415/"])
      expect((await get(session, url)).status).toBe(403);
    expect(link.handle).not.toHaveBeenCalled();
    const done = vi.fn();
    session.beforeRequest!({ url: "wss://example.com/" }, done);
    expect(done).toHaveBeenCalledWith({ cancel: true });
    for (const permission of ["media", "geolocation", "clipboard-read"]) {
      const answer = vi.fn();
      session.permission!(undefined, permission, answer);
      expect(answer).toHaveBeenCalledWith(false);
    }

    const event = { url: "https://example.com/a", preventDefault: vi.fn() };
    window.webContents.emit("will-navigate", event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(window.openHandler({ url: "file:///etc/passwd" })).toEqual({
      action: "deny",
    });
    expect(electron.openExternal.mock.calls).toEqual([
      ["https://example.com/a"],
    ]);
    window.openHandler({ url: `${DEVICE_ORIGIN}/api/attachment?p=a` });
    expect(window.webContents.downloadURL).toHaveBeenCalled();
  });

  it("ends the connection when it closes, and forgets a removed device", async () => {
    const { window, session } = show();
    expect(devices.owns(window as never)).toBe(true);
    await devices.forget("desk");
    expect(disconnect).toHaveBeenCalledWith(link);
    expect(devices.owns(window as never)).toBe(false);
    expect(session.clearStorageData).toHaveBeenCalled();
  });
});

it("waits for Pine Cloud's machine, and wakes it when it is used", () => {
  link.cloud = { state: "waking" };
  const { window } = show();
  const connected = { state: "connected" } as const;
  set(connected);
  expect(window.url).toContain("/.pine-link/status");
  link.cloud = { state: "awake" };
  set(connected);
  expect(window.url).toBe(`${DEVICE_ORIGIN}/`);
  // The page stays while it sleeps.
  window.loadURL.mockClear();
  link.cloud = { state: "asleep" };
  set(connected);
  expect(window.loadURL).not.toHaveBeenCalled();
  window.webContents.emit("input-event", {}, { type: "mouseMove" });
  expect(link.use).not.toHaveBeenCalled();
  window.webContents.emit("input-event", {}, { type: "mouseDown" });
  expect(link.use).toHaveBeenCalledOnce();
  link.cloud = { state: "empty" };
  set(connected);
  expect(window.url).toContain("/.pine-link/status");
});

import { createHash } from "node:crypto";
import {
  BrowserWindow,
  ipcMain,
  nativeTheme,
  session,
  shell,
  type Session,
} from "electron";
import { z } from "zod";
import {
  DEVICE_LINK_PROBLEMS,
  DEVICE_ORIGIN,
  GET_ACCOUNT_DEVICES_CHANNEL,
  OPEN_ACCOUNT_DEVICE_CHANNEL,
  REMOVE_ACCOUNT_DEVICE_CHANNEL,
  type AccountDevicesResult,
  type DeviceWindowTexts,
  type OpenAccountDeviceRequest,
} from "../../shared/deviceLinks";
import { cloudConnection } from "../../shared/pineCloud";
import type { DeviceLinkState } from "../remote/deviceLink";
import type { DeviceLinks, DeviceUse } from "../remote/deviceLinks";
import {
  RETRY_PATH,
  STATUS_PATH,
  deviceStatusPage,
  statusResponse,
} from "./deviceStatusPage";

const SMALLEST = { minWidth: 720, minHeight: 540 };

/** The other Pine's page may do these; everything else is refused. */
const ALLOWED_PERMISSIONS = new Set([
  "clipboard-sanitized-write",
  "fullscreen",
]);

export interface DeviceWindowsOptions {
  links: () => DeviceLinks | undefined;
  /** Keeps what one user's windows remember apart from another's. */
  scope: () => string;
  iconPath: string;
}

interface OpenDevice {
  window: BrowserWindow;
  link: DeviceUse;
  name: string;
  texts: DeviceWindowTexts;
  /** The page to come back to once the device answers again. */
  returnTo: string;
  /** The status page on screen, or nothing while Pine is. */
  status: string | undefined;
}

/**
 * Windows in which other devices' Pines run. Such a page comes from another
 * computer, so it gets no preload and no Node, a session of its own that
 * reaches that one device only, and nothing of this Pine's.
 */
export class DeviceWindows {
  private readonly open = new Map<string, OpenDevice>();
  private readonly prepared = new Set<string>();

  constructor(private readonly options: DeviceWindowsOptions) {}

  owns(window: BrowserWindow): boolean {
    return [...this.open.values()].some((entry) => entry.window === window);
  }

  /** Opens the device, or brings its window forward and tries again. */
  show({ id, name, texts, path }: OpenAccountDeviceRequest): void {
    const page = path === undefined ? undefined : devicePage(path);
    const existing = this.open.get(id);
    if (existing) {
      existing.texts = texts;
      if (page) {
        existing.returnTo = page;
        if (existing.status === undefined) load(existing.window, page);
      }
      if (existing.window.isMinimized()) existing.window.restore();
      existing.window.show();
      existing.window.focus();
      const { link } = existing;
      if (link.cloud || link.state.state === "failed") link.connect();
      return;
    }
    const links = this.options.links();
    if (!links) throw new Error("Pine has no account service.");
    const partition = this.partition(id);
    this.prepare(partition, id);
    const window = new BrowserWindow({
      title: name,
      icon: this.options.iconPath,
      width: 1_180,
      height: 800,
      ...SMALLEST,
      backgroundColor: nativeTheme.shouldUseDarkColors ? "#171717" : "#ffffff",
      autoHideMenuBar: process.platform !== "darwin",
      webPreferences: {
        partition,
        allowRunningInsecureContent: false,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });
    const opened: { device?: OpenDevice } = {};
    const link = links.connect(id, (state) => {
      if (opened.device) this.follow(opened.device, state);
    });
    const device: OpenDevice = {
      window,
      link,
      name,
      texts,
      returnTo: page ?? `${DEVICE_ORIGIN}/`,
      // Not Pine yet, also where the device is connected already.
      status: "",
    };
    opened.device = device;
    this.open.set(id, device);
    this.guard(device);
    window.once("closed", () => {
      this.open.delete(id);
      links.disconnect(link);
    });
    this.follow(device, link.state);
  }

  closeAll(): void {
    for (const { window } of [...this.open.values()]) window.close();
  }

  /** A removed device's window goes, with all that its Pine kept here. */
  async forget(id: string): Promise<void> {
    this.open.get(id)?.window.close();
    await session.fromPartition(this.partition(id)).clearStorageData();
  }

  private partition(id: string): string {
    const digest = createHash("sha256")
      .update(`${this.options.scope()}\n${id}`)
      .digest("hex");
    return `persist:pine-device-${digest.slice(0, 32)}`;
  }

  /** Shows the state, or the device's Pine once it answers. */
  private follow(device: OpenDevice, reached: DeviceLinkState): void {
    const { window } = device;
    if (window.isDestroyed()) return;
    const state = cloudConnection(reached, device.link.cloud);
    // Pine Cloud went to sleep or wakes up, which the page waits for.
    if (reached.state === "connected" && state.state === "connecting")
      if (device.status === undefined) return;
    // The page stays while its requests wait for the connection.
    if (state.state === "reconnecting") return;
    if (state.state === "connected") {
      if (device.status === undefined) return;
      device.status = undefined;
      load(window, device.returnTo);
      return;
    }
    const page = deviceStatusPage(state, device.name, device.texts);
    if (device.status === page) return;
    const current = window.webContents.getURL();
    if (device.status === undefined && isDevicePage(current))
      device.returnTo = current;
    device.status = page;
    load(window, `${DEVICE_ORIGIN}${STATUS_PATH}`);
  }

  private guard(device: OpenDevice): void {
    const { window, link } = device;
    const { webContents } = window;
    // Its addresses would reach the network past the session's handlers.
    webContents.setWebRTCIPHandlingPolicy("disable_non_proxied_udp");
    window.on("page-title-updated", (event, title) => {
      event.preventDefault();
      window.setTitle(
        device.status === undefined && title
          ? `${title} — ${device.name}`
          : device.name,
      );
    });
    // Someone at work here keeps Pine Cloud awake, or wakes it.
    webContents.on("input-event", (_event, { type }) => {
      if (type === "mouseDown" || type === "rawKeyDown" || type === "keyDown")
        link.use();
    });
    webContents.on("will-navigate", (event) => {
      const url = new URL(event.url);
      if (url.origin === DEVICE_ORIGIN) {
        if (url.pathname !== RETRY_PATH) return;
        event.preventDefault();
        link.connect();
        return;
      }
      event.preventDefault();
      openElsewhere(event.url);
    });
    webContents.on("will-frame-navigate", (event) => {
      if (!event.isMainFrame && !isInnerPage(event.url)) event.preventDefault();
    });
    webContents.setWindowOpenHandler(({ url }) => {
      // The browser interface opens files of its own this way.
      if (URL.parse(url)?.origin === DEVICE_ORIGIN)
        webContents.downloadURL(url);
      else openElsewhere(url);
      return { action: "deny" };
    });
    webContents.on("will-attach-webview", (event) => event.preventDefault());
  }

  /** Makes a session in which only this device can be reached. */
  private prepare(partition: string, id: string): void {
    if (this.prepared.has(partition)) return;
    this.prepared.add(partition);
    const own: Session = session.fromPartition(partition);
    own.setPermissionRequestHandler((_contents, permission, done) =>
      done(ALLOWED_PERMISSIONS.has(permission)),
    );
    own.setPermissionCheckHandler((_contents, permission) =>
      ALLOWED_PERMISSIONS.has(permission),
    );
    own.webRequest.onBeforeRequest(({ url }, done) =>
      done({ cancel: /^wss?:/i.test(url) }),
    );
    own.protocol.handle("http", refuse);
    own.protocol.handle("https", (request) => {
      const url = new URL(request.url);
      const device = this.open.get(id);
      if (url.origin !== DEVICE_ORIGIN || !device) return refuse();
      if (device.status !== undefined)
        return request.method === "GET" && url.pathname === STATUS_PATH
          ? statusResponse(device.status)
          : new Response(null, { status: 503 });
      return device.link.handle(request);
    });
  }
}

function refuse(): Response {
  return new Response(null, { status: 403 });
}

function load(window: BrowserWindow, url: string): void {
  // A newer page replacing this one makes it fail, which is as meant.
  window.loadURL(url).catch(() => undefined);
}

function devicePage(path: string): string {
  const url = new URL(path, DEVICE_ORIGIN);
  if (url.origin !== DEVICE_ORIGIN) throw new Error("Not a page of Pine.");
  return url.href;
}

function isDevicePage(url: string): boolean {
  const parsed = URL.parse(url);
  return (
    parsed?.origin === DEVICE_ORIGIN &&
    !parsed.pathname.startsWith("/.pine-link/")
  );
}

/** Frames of the page itself, such as its file previews. */
function isInnerPage(url: string): boolean {
  return (
    URL.parse(url)?.origin === DEVICE_ORIGIN || /^(about|blob|data):/.test(url)
  );
}

function openElsewhere(url: string): void {
  if (/^https?:$/.test(URL.parse(url)?.protocol ?? ""))
    void shell.openExternal(url).catch(() => undefined);
}

const TextSchema = z.object({
  title: z.string().max(200),
  description: z.string().max(500),
});
const DeviceIdSchema = z.string().min(1).max(200);
const OpenSchema = z.object({
  id: DeviceIdSchema,
  name: z.string().max(200),
  texts: z.object({
    locale: z.string().max(20),
    retry: z.string().max(100),
    connecting: TextSchema,
    confirming: TextSchema,
    problems: z.record(z.enum(DEVICE_LINK_PROBLEMS), TextSchema),
  }),
  path: z.string().startsWith("/").max(2_000).optional(),
});

/**
 * Registered on `ipcMain` itself, never on the shared router, so neither the
 * browser interface nor a paired device can list, open or remove devices.
 */
export function registerDeviceWindowIpc(
  windows: DeviceWindows,
  links: () => DeviceLinks | undefined,
  /** Clears what the device's page kept as a frame. */
  forgetFrame: (id: string) => Promise<void>,
): void {
  ipcMain.handle(
    GET_ACCOUNT_DEVICES_CHANNEL,
    async (): Promise<AccountDevicesResult> =>
      (await links()?.devices()) ?? { status: "signed-out" },
  );
  ipcMain.handle(
    REMOVE_ACCOUNT_DEVICE_CHANNEL,
    async (_event, request: unknown): Promise<AccountDevicesResult> => {
      const id = DeviceIdSchema.parse(request);
      const result = await links()?.remove(id);
      await Promise.all([windows.forget(id), forgetFrame(id)]);
      return result ?? { status: "signed-out" };
    },
  );
  ipcMain.handle(OPEN_ACCOUNT_DEVICE_CHANNEL, (_event, request: unknown) =>
    windows.show(OpenSchema.parse(request)),
  );
}

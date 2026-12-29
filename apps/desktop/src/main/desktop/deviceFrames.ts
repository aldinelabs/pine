import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  ipcMain,
  protocol,
  session,
  webContents,
  type IpcMainInvokeEvent,
  type Session,
  type WebContents,
  type WebFrameMain,
} from "electron";
import { z } from "zod";
import {
  DEVICE_CONVERSATIONS_CHANGED_CHANNEL,
  DEVICE_PROTOCOL,
  GET_DEVICE_CONVERSATIONS_CHANNEL,
  HOLD_DEVICE_CHANNEL,
  RELEASE_DEVICE_CHANNEL,
  RETRY_DEVICE_CHANNEL,
  SEND_FILES_TO_DEVICE_CHANNEL,
  UNLOCK_CLOUD_CHANNEL,
  USE_DEVICE_CHANNEL,
} from "../../shared/deviceConversations";
import type { SyncResult } from "../../shared/accountSyncApi";
import type { DeviceConversationsService } from "../remote/deviceConversations";

/**
 * Must be registered before the app is ready. `corsEnabled` lets the page
 * load its own modules; it lets no other page read anything, as no answer
 * says that it may.
 */
export const DEVICE_SCHEME: Electron.CustomScheme = {
  scheme: DEVICE_PROTOCOL,
  privileges: {
    standard: true,
    secure: true,
    stream: true,
    supportFetchAPI: true,
    corsEnabled: true,
  },
};

const DEVICE_PREFIX = `${DEVICE_PROTOCOL}://`;
/** All else is refused: the microphone, reading the clipboard, notices. */
const ALLOWED_PERMISSIONS = new Set([
  "clipboard-sanitized-write",
  "fullscreen",
]);

/**
 * Adds to the page's own policy, so it can only narrow it. The page runs in
 * this computer's network, where only its device may be reached. Pictures are
 * the exception, as conversations show them from the web.
 */
const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  "font-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "frame-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "webrtc 'block'",
].join("; ");

/** The device's answer, made fit to be a frame in this app. */
export function framedResponse(answer: Response): Response {
  const headers = new Headers(answer.headers);
  // It keeps browsers from framing Pine; here only this app can.
  headers.delete("X-Frame-Options");
  headers.append("Content-Security-Policy", POLICY);
  return new Response(answer.body, { status: answer.status, headers });
}

function deviceOrigin(url: string | undefined): string | undefined {
  if (!url?.startsWith(DEVICE_PREFIX)) return undefined;
  const [host] = url.slice(DEVICE_PREFIX.length).split(/[/?#]/);
  return `${DEVICE_PREFIX}${host}`;
}

/** The device whose page a frame shows or is part of. */
function deviceOf(frame: WebFrameMain | null | undefined): string | undefined {
  for (let at = frame; at; at = at.parent) {
    const origin = deviceOrigin(at.url) ?? deviceOrigin(at.origin);
    if (origin) return origin;
  }
  return undefined;
}

/**
 * Keeps a device's page in its place: Pine's own page puts it there, and it
 * goes nowhere but to other pages of the same device. `sandbox` on the frame
 * says the same to the page; this holds whatever the markup says.
 */
export function guardDeviceFrames(contents: WebContents): void {
  contents.on("will-frame-navigate", (event) => {
    if (event.isMainFrame) return;
    const target = deviceOrigin(event.url);
    const own = deviceOf(event.frame);
    const from = deviceOf(event.initiator);
    if (!target && !own && !from) return;
    const isSame =
      target !== undefined &&
      (own ?? target) === target &&
      (from ?? target) === target;
    const isPlaced =
      own !== undefined || event.frame?.parent === contents.mainFrame;
    const isByPine =
      from !== undefined ||
      !event.initiator ||
      event.initiator === contents.mainFrame;
    const isInner = own !== undefined && /^(about|blob|data):/.test(event.url);
    if (!(isInner || (isSame && isPlaced && isByPine))) event.preventDefault();
  });
}

/** Refuses a device's page what Pine's own page may do. */
export function limitDevicePermissions(own: Session): void {
  own.setPermissionRequestHandler((_contents, permission, done, details) =>
    done(
      deviceOrigin(details.requestingUrl) === undefined ||
        ALLOWED_PERMISSIONS.has(permission),
    ),
  );
  own.setPermissionCheckHandler(
    (_contents, permission, origin, details) =>
      (deviceOrigin(origin) ??
        deviceOrigin(details.requestingUrl) ??
        deviceOrigin(details.securityOrigin)) === undefined ||
      ALLOWED_PERMISSIONS.has(permission),
  );
}

const deviceId = z.string().min(1).max(200);
const holder = z.string().min(1).max(200);
const holdSchema = z.object({ deviceId, holder });
const sendSchema = z.object({
  deviceId,
  projectId: z.string().min(1).max(200),
  paths: z.array(z.string().min(1).max(4_096)).max(50),
});

export interface DeviceFramesOptions {
  service: () => DeviceConversationsService | undefined;
  /** Whether a window may read this file already, so that it may send it. */
  mayRead(filePath: string): Promise<boolean>;
  /** Lets Pine Cloud open the account's private key. */
  unlockCloud(): Promise<SyncResult>;
}

/**
 * Registered on `ipcMain` itself, never on the shared router: neither the
 * browser interface nor a device's page can reach other devices.
 */
export function registerDeviceFrames(options: DeviceFramesOptions): void {
  const followed = new WeakSet<WebContents>();
  const service = (event: IpcMainInvokeEvent): DeviceConversationsService => {
    const found = options.service();
    if (!found) throw new Error("Pine has no account service.");
    const { sender } = event;
    // Only Pine's own page, whatever a frame in it might get hold of.
    if (event.senderFrame !== sender.mainFrame)
      throw new Error("Not for a page inside Pine.");
    if (!followed.has(sender)) {
      followed.add(sender);
      const { id } = sender;
      const release = () => options.service()?.releaseClient(id);
      sender.once("destroyed", release);
      sender.on("render-process-gone", release);
      sender.on("did-start-navigation", (details) => {
        if (details.isMainFrame && !details.isSameDocument) release();
      });
      found.onChange ??= (devices, clientIds) => {
        for (const clientId of clientIds) {
          const target = webContents.fromId(clientId);
          if (target && !target.isDestroyed())
            target.send(DEVICE_CONVERSATIONS_CHANGED_CHANNEL, devices);
        }
      };
    }
    return found;
  };
  ipcMain.handle(GET_DEVICE_CONVERSATIONS_CHANNEL, (event) =>
    service(event).list(event.sender.id),
  );
  ipcMain.handle(HOLD_DEVICE_CHANNEL, (event, request: unknown) =>
    service(event).hold(event.sender.id, holdSchema.parse(request)),
  );
  ipcMain.handle(RELEASE_DEVICE_CHANNEL, (event, request: unknown) =>
    service(event).release(event.sender.id, holder.parse(request)),
  );
  ipcMain.handle(RETRY_DEVICE_CHANNEL, (event, request: unknown) =>
    service(event).retry(deviceId.parse(request)),
  );
  ipcMain.handle(USE_DEVICE_CHANNEL, (event, request: unknown) =>
    service(event).use(deviceId.parse(request)),
  );
  ipcMain.handle(UNLOCK_CLOUD_CHANNEL, (event) => {
    service(event);
    return options.unlockCloud();
  });
  ipcMain.handle(
    SEND_FILES_TO_DEVICE_CHANNEL,
    async (event, request: unknown) => {
      const devices = service(event);
      const { deviceId: id, projectId, paths } = sendSchema.parse(request);
      const files = paths.map((filePath) => path.resolve(filePath));
      for (const filePath of files)
        if (!(await options.mayRead(filePath)))
          throw new Error("This file has not been shared with Pine.");
      return devices.sendFiles(
        id,
        projectId,
        files.map((filePath) => ({
          name: path.basename(filePath),
          read: () => readFile(filePath),
        })),
      );
    },
  );
}

/** Serves devices' pages to this app's own session. After it is ready. */
export function serveDeviceFrames(
  service: () => DeviceConversationsService | undefined,
): void {
  limitDevicePermissions(session.defaultSession);
  protocol.handle(DEVICE_PROTOCOL, async (request) => {
    const devices = service();
    if (!devices) return new Response(null, { status: 404 });
    return framedResponse(await devices.handle(request));
  });
}

/** What a device's page kept here goes with the device. */
export async function forgetDeviceFrame(origin: string): Promise<void> {
  await session.defaultSession.clearStorageData({ origin });
}

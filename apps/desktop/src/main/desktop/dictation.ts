import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { BrowserWindow, ipcMain, shell, webContents } from "electron";
import type { WebContents } from "electron";
import { z } from "zod";
import {
  DICTATION_AVAILABLE_CHANNEL,
  DICTATION_CANCEL_CHANNEL,
  DICTATION_EVENT_CHANNEL,
  DICTATION_INPUT_DEVICES_CHANNEL,
  DICTATION_OPEN_SETTINGS_CHANNEL,
  DICTATION_START_CHANNEL,
  DICTATION_STOP_CHANNEL,
  type ConnectedInputDevice,
} from "../../shared/dictation";
import { LIVE_CONTEXT_LOCALES } from "../../shared/liveContext";
import { DictationService, parseInputDevices } from "../dictation";
import {
  liveContextHelperPath,
  liveContextUnavailableReason,
} from "./liveContext";

const idSchema = z.uuid();
const startSchema = z.object({
  id: idSchema,
  locale: z.enum(LIVE_CONTEXT_LOCALES),
});

/** Reads what is connected; macOS asks for no permission. */
async function listInputDevices(): Promise<ConnectedInputDevice[]> {
  const file = liveContextHelperPath();
  if (!file || liveContextUnavailableReason() !== null) return [];
  const { stdout } = await promisify(execFile)(file, ["--input-devices"], {
    timeout: 5000,
  });
  return parseInputDevices(stdout);
}

/**
 * Registered on `ipcMain` itself, never on the shared router: only this
 * Mac's windows may listen, never the browser interface or a paired phone.
 */
export function createDictation(options: {
  /** The id of the microphone chosen in Settings, if any. */
  inputDevice(): string | undefined;
  /** Keeps a window that hides on blur open while macOS asks. */
  whileModal(contents: WebContents, answered: Promise<void>): Promise<void>;
}): DictationService {
  const service = new DictationService({
    available: () => liveContextUnavailableReason() === null,
    spawnHelper: () => {
      const file = liveContextHelperPath();
      if (!file) throw new Error("The Live Context helper is missing.");
      // A child of Pine, so macOS asks for the microphone on Pine's behalf.
      return spawn(file, [], { stdio: ["pipe", "pipe", "pipe"] });
    },
    inputDevice: () => options.inputDevice(),
    onPermissionPrompt: (ownerId, answered) => {
      const contents = webContents.fromId(ownerId);
      if (contents) void options.whileModal(contents, answered);
    },
  });
  const watched = new WeakSet<WebContents>();
  ipcMain.handle(DICTATION_AVAILABLE_CHANNEL, () => service.available());
  ipcMain.handle(DICTATION_START_CHANNEL, (event, request: unknown) => {
    const { sender } = event;
    // Only a window's own page dictates, not something embedded in it.
    if (!BrowserWindow.fromWebContents(sender))
      throw new Error("Only a Pine window can dictate.");
    if (!watched.has(sender)) {
      watched.add(sender);
      const gone = (): void => service.ownerGone(sender.id);
      sender.once("destroyed", gone);
      sender.on("render-process-gone", gone);
      // A reload loses the composer that was listening.
      sender.on("did-navigate", gone);
    }
    service.start(
      {
        id: sender.id,
        emit: (update) => {
          if (!sender.isDestroyed())
            sender.send(DICTATION_EVENT_CHANNEL, update);
        },
      },
      startSchema.parse(request),
    );
  });
  ipcMain.handle(DICTATION_STOP_CHANNEL, (event, id: unknown) =>
    service.stop(event.sender.id, idSchema.parse(id)),
  );
  ipcMain.handle(DICTATION_CANCEL_CHANNEL, (event, id: unknown) =>
    service.cancel(event.sender.id, idSchema.parse(id)),
  );
  ipcMain.handle(DICTATION_INPUT_DEVICES_CHANNEL, () => listInputDevices());
  ipcMain.handle(DICTATION_OPEN_SETTINGS_CHANNEL, async (): Promise<void> => {
    await shell.openExternal(
      "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone",
    );
  });
  return service;
}

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { app, BrowserWindow, ipcMain, shell } from "electron";
import { z } from "zod";
import {
  LIVE_CONTEXT_DELETE_CHANNEL,
  LIVE_CONTEXT_EVENT_CHANNEL,
  LIVE_CONTEXT_MERGE_SPEAKERS_CHANNEL,
  LIVE_CONTEXT_OPEN_PRIVACY_SETTINGS_CHANNEL,
  LIVE_CONTEXT_RENAME_SPEAKER_CHANNEL,
  LIVE_CONTEXT_PAUSE_CHANNEL,
  LIVE_CONTEXT_RESUME_CHANNEL,
  LIVE_CONTEXT_SOURCES,
  LIVE_CONTEXT_START_CHANNEL,
  LIVE_CONTEXT_CREATE_SESSION_CHANNEL,
  LIVE_CONTEXT_STATUS_CHANNEL,
  LIVE_CONTEXT_STOP_CHANNEL,
  LIVE_CONTEXT_TRANSCRIPT_CHANNEL,
  LIVE_CONTEXT_TRANSLATION_CHANNEL,
  LIVE_CONTEXT_TRANSLATION_LANGUAGES,
  type LiveContextEvent,
  type LiveContextUnavailableReason,
} from "../../shared/liveContext";
import {
  LIVE_CONTEXT_SPEAKER_KEY,
  LIVE_CONTEXT_SPEAKER_NAME_MAX,
} from "../../shared/liveContextSpeakers";
import type { PineApprovalMode } from "../../shared/agent";
import type { PineSessionSummary } from "../../shared/sessions";
import type {
  LiveTranslationRequest,
  LiveTranslationResult,
} from "../../shared/liveTranslation";
import { LiveContextService } from "../liveContext";
import { defaultCaptureLocale } from "../liveContextCapture";
import {
  createVoiceTranscriber,
  type VoiceTranscriber,
} from "../voiceTranscription";
import {
  bundledSpeakerModels,
  removeDownloadedSpeakerModels,
  SPEAKER_MODELS_FOLDER,
  type SpeakerModelPaths,
} from "../liveContextSpeakerModels";

/** Packaged apps carry it in Resources; dev runs use the build folder. */
export function liveContextHelperPath(): string | undefined {
  return [
    path.join(process.resourcesPath, "pine-live-context"),
    path.join(app.getAppPath(), "native/live-context/build/pine-live-context"),
  ].find((candidate) => existsSync(candidate));
}

/**
 * sherpa-onnx and the speaker models ship beside the helper (see
 * scripts/build-native.mjs); a build without either has no speaker labels.
 */
function speakerModels(): SpeakerModelPaths | undefined {
  const helper = liveContextHelperPath();
  if (!helper) return undefined;
  const folder = path.dirname(helper);
  if (
    !existsSync(
      path.join(folder, "live-context-lib/libsherpa-onnx-c-api.dylib"),
    )
  )
    return undefined;
  return bundledSpeakerModels(path.join(folder, SPEAKER_MODELS_FOLDER));
}

export function liveContextUnavailableReason(): LiveContextUnavailableReason | null {
  if (process.platform !== "darwin") return "platform";
  const major = Number.parseInt(process.getSystemVersion(), 10);
  if (!(major >= 26)) return "platform";
  return liveContextHelperPath() ? null : "helper-missing";
}

/**
 * WeChat voice messages without the server's transcript, transcribed by the
 * helper's one-shot `--transcribe` mode in Pine's interface language (the
 * helper retries another language when the text points to one). Undefined
 * where Live Context cannot run.
 */
export function createWeChatVoiceTranscriber(options: {
  uiLocale(): string;
  temporaryDirectory: string;
}): VoiceTranscriber | undefined {
  return createVoiceTranscriber({
    available: () => liveContextUnavailableReason() === null,
    spawn: (args) => {
      const file = liveContextHelperPath();
      if (!file) throw new Error("The Live Context helper is missing.");
      return spawn(file, [...args], { stdio: ["ignore", "pipe", "ignore"] });
    },
    locale: () => defaultCaptureLocale(options.uiLocale()),
    temporaryDirectory: options.temporaryDirectory,
  });
}

function broadcast(event: LiveContextEvent): void {
  for (const window of BrowserWindow.getAllWindows())
    if (!window.isDestroyed())
      window.webContents.send(LIVE_CONTEXT_EVENT_CHANNEL, event);
}

const targetSchema = z.object({
  projectId: z.uuid(),
  sessionId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
});
const startSchema = targetSchema.extend({
  sources: z.array(z.enum(LIVE_CONTEXT_SOURCES)).min(1).max(2),
  locale: z
    .string()
    .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)
    .max(35),
  speakers: z.boolean().optional(),
  translation: z.enum(LIVE_CONTEXT_TRANSLATION_LANGUAGES).optional(),
});
const translationSchema = targetSchema.extend({
  language: z.enum(LIVE_CONTEXT_TRANSLATION_LANGUAGES).nullable(),
});
const createSessionSchema = z.object({
  projectId: z.uuid(),
  approvalMode: z
    .enum(["let-me-review", "auto-approve", "autonomous", "YOLO"])
    .optional(),
});
const speakerKeySchema = z
  .string()
  .regex(LIVE_CONTEXT_SPEAKER_KEY)
  .transform((key) => key as `${"mic" | "system"}-${number}`);
const renameSchema = targetSchema.extend({
  speaker: speakerKeySchema,
  name: z.string().max(LIVE_CONTEXT_SPEAKER_NAME_MAX * 4),
});
const mergeSchema = targetSchema.extend({
  from: speakerKeySchema,
  into: speakerKeySchema,
});

/**
 * Registered on `ipcMain` itself, never on the shared router: only this
 * Mac's windows may listen, never the browser interface or a paired phone.
 */
export function createLiveContext(options: {
  projectRoot(projectId: string): string;
  /** Starts an empty session for the window to capture into. */
  createSession(
    clientId: number,
    projectId: string,
    approvalMode?: PineApprovalMode,
  ): Promise<PineSessionSummary>;
  /** Calls the live translation model in the agent process. */
  translate(request: LiveTranslationRequest): Promise<LiveTranslationResult>;
}): LiveContextService {
  const service = new LiveContextService({
    unavailableReason: liveContextUnavailableReason,
    spawnHelper: () => {
      const file = liveContextHelperPath();
      if (!file) throw new Error("The Live Context helper is missing.");
      // A child of Pine, so macOS asks for microphone and system audio
      // access on Pine's behalf and lists Pine in Privacy & Security.
      return spawn(file, [], { stdio: ["pipe", "pipe", "pipe"] });
    },
    projectRoot: (projectId) => options.projectRoot(projectId),
    emit: broadcast,
    translate: (request) => options.translate(request),
    speakers: {
      available: () => speakerModels() !== undefined,
      models: () => {
        const models = speakerModels();
        if (!models) throw new Error("The speaker models are missing.");
        return models;
      },
    },
  });
  // Earlier versions downloaded the models; the app carries them now.
  void removeDownloadedSpeakerModels(app.getPath("userData"));
  ipcMain.handle(LIVE_CONTEXT_STATUS_CHANNEL, () => service.status());
  ipcMain.handle(LIVE_CONTEXT_START_CHANNEL, (_event, request: unknown) =>
    service.start(startSchema.parse(request)),
  );
  ipcMain.handle(
    LIVE_CONTEXT_CREATE_SESSION_CHANNEL,
    (event, request: unknown) => {
      const { projectId, approvalMode } = createSessionSchema.parse(request);
      return options.createSession(event.sender.id, projectId, approvalMode);
    },
  );
  ipcMain.handle(LIVE_CONTEXT_PAUSE_CHANNEL, () => service.pause());
  ipcMain.handle(LIVE_CONTEXT_RESUME_CHANNEL, () => service.resume());
  ipcMain.handle(LIVE_CONTEXT_STOP_CHANNEL, () => service.stop());
  ipcMain.handle(LIVE_CONTEXT_TRANSCRIPT_CHANNEL, (_event, request: unknown) =>
    service.transcript(targetSchema.parse(request)),
  );
  ipcMain.handle(LIVE_CONTEXT_DELETE_CHANNEL, (_event, request: unknown) =>
    service.deleteTranscript(targetSchema.parse(request)),
  );
  ipcMain.handle(LIVE_CONTEXT_TRANSLATION_CHANNEL, (_event, request: unknown) =>
    service.setTranslation(translationSchema.parse(request)),
  );
  ipcMain.handle(
    LIVE_CONTEXT_RENAME_SPEAKER_CHANNEL,
    (_event, request: unknown) =>
      service.renameSpeaker(renameSchema.parse(request)),
  );
  ipcMain.handle(
    LIVE_CONTEXT_MERGE_SPEAKERS_CHANNEL,
    (_event, request: unknown) =>
      service.mergeSpeakers(mergeSchema.parse(request)),
  );
  ipcMain.handle(
    LIVE_CONTEXT_OPEN_PRIVACY_SETTINGS_CHANNEL,
    async (_event, request: unknown): Promise<void> => {
      const source = z.enum(LIVE_CONTEXT_SOURCES).parse(request);
      await shell.openExternal(
        `x-apple.systempreferences:com.apple.preference.security?${
          source === "mic" ? "Privacy_Microphone" : "Privacy_ScreenCapture"
        }`,
      );
    },
  );
  return service;
}

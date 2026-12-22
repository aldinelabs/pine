import { randomUUID } from "node:crypto";
import { copyFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  shell,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type OpenDialogOptions,
} from "electron";
import {
  OPEN_ATTACHMENT_CHANNEL,
  PICK_ATTACHMENT_FOLDERS_CHANNEL,
  PICK_ATTACHMENTS_CHANNEL,
  type OpenAttachmentResult,
  type PickAttachmentsResult,
} from "../../shared/attachments";
import { OPEN_PROVIDER_AUTH_URL_CHANNEL } from "../../shared/models";
import {
  PICK_PI_AGENT_DIR_CHANNEL,
  REVEAL_PI_PROVIDERS_CHANNEL,
  type PickPiAgentDirResult,
} from "../../shared/piProviders";
import { setPiProviders } from "../core/requests/settings";
import {
  SAVE_ARTIFACT_VERSION_CHANNEL,
  SAVE_EXPORTED_FILE_CHANNEL,
  START_PRESENTED_FILE_DRAG_CHANNEL,
  START_PROJECT_FILE_DRAG_CHANNEL,
  type SaveArtifactVersionResult,
  type SaveExportedFileResult,
} from "../../shared/projectFiles";
import {
  PICK_PROJECT_FOLDERS_CHANNEL,
  type PickProjectFoldersResult,
} from "../../shared/projects";
import {
  EXPORT_SESSION_CHANNEL,
  type ExportSessionResult,
} from "../../shared/sessions";
import {
  isPineHapticPattern,
  OPEN_EXTERNAL_URL_CHANNEL,
  PERFORM_HAPTIC_CHANNEL,
} from "../../shared/window";
import { WORKBENCH_STATE_RESPONSE_CHANNEL } from "../../shared/workbench";
import type { PineCore } from "../core/pineCore";
import { inspectAttachmentPaths } from "../core/requests/files";
import {
  ArtifactVersionRequestSchema,
  ProjectSessionRequestSchema,
} from "../core/requestSchemas";
import { performHaptic } from "../haptics";
import { ProjectEntryReferenceSchema } from "../projectFileOperations";
import {
  startPresentedFileDrag,
  startProjectFileDrag,
} from "../projectFileDrag";
import type { QuickComposerController } from "../quickComposer";

const SaveExportedFileRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  data: z.instanceof(Uint8Array),
});

/** The save dialog's filter for a generated file, by its extension. */
function exportedFileFilters(fileName: string): Electron.FileFilter[] {
  const extension = path.extname(fileName).slice(1).toLowerCase();
  if (extension === "csv") return [{ name: "CSV", extensions: ["csv"] }];
  if (extension === "xlsx")
    return [{ name: "Excel Workbook", extensions: ["xlsx"] }];
  if (extension === "jpg" || extension === "jpeg")
    return [{ name: "JPEG Image", extensions: ["jpg", "jpeg"] }];
  return [];
}

const PickProjectFoldersRequestSchema = z.object({
  mode: z.enum(["context", "default"]),
});
const ExternalUrlSchema = z.url().refine((url) => {
  try {
    return ["http:", "https:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
});
const OpenAttachmentRequestSchema = z.object({
  path: z
    .string()
    .min(1)
    .max(4_096)
    .refine((attachmentPath) => path.isAbsolute(attachmentPath)),
});

type IpcListener = (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown;

/**
 * IPC that only a desktop window can make: native dialogs, the system
 * browser and file manager, and native drags. The browser interface has its
 * own equivalents in the page.
 */
export function registerNativeIpc(
  core: PineCore,
  quickComposer: QuickComposerController,
): void {
  /** Traces handlers that block on the user, like the shared requests. */
  function handleTraced(channel: string, listener: IpcListener): void {
    ipcMain.handle(channel, (event, ...args) =>
      core.diagnostics.trace(channel, event.sender.id, () =>
        listener(event, ...args),
      ),
    );
  }

  async function pickAttachments(
    event: IpcMainInvokeEvent,
    options: OpenDialogOptions,
  ): Promise<PickAttachmentsResult> {
    const parentWindow = BrowserWindow.fromWebContents(event.sender);
    const selection = await quickComposer.whileModal(
      event.sender,
      parentWindow
        ? dialog.showOpenDialog(parentWindow, options)
        : dialog.showOpenDialog(options),
    );
    if (selection.canceled) return { attachments: [] };
    const result = await inspectAttachmentPaths(selection.filePaths);
    core.rememberAttachments(
      event.sender.id,
      result.attachments.map((attachment) => attachment.path),
    );
    return result;
  }

  ipcMain.on(WORKBENCH_STATE_RESPONSE_CHANNEL, (event, response: unknown) => {
    core.workbenchStateRequests.respond(event.sender.id, response);
  });

  ipcMain.on(PERFORM_HAPTIC_CHANNEL, (_event, pattern: unknown) => {
    if (isPineHapticPattern(pattern)) performHaptic(pattern);
  });

  ipcMain.handle(OPEN_EXTERNAL_URL_CHANNEL, async (_event, url: unknown) => {
    await shell.openExternal(ExternalUrlSchema.parse(url));
  });

  ipcMain.handle(
    OPEN_PROVIDER_AUTH_URL_CHANNEL,
    async (_event, url: unknown) => {
      await shell.openExternal(ExternalUrlSchema.parse(url));
    },
  );

  ipcMain.handle(PICK_ATTACHMENTS_CHANNEL, (event) =>
    pickAttachments(event, {
      title: "Add Attachments",
      buttonLabel: "Add",
      properties: ["openFile", "multiSelections"],
    }),
  );

  handleTraced(PICK_ATTACHMENT_FOLDERS_CHANNEL, (event) =>
    pickAttachments(event, {
      title: "Add Attachment Folders",
      buttonLabel: "Add",
      properties: ["openDirectory", "multiSelections"],
    }),
  );

  // The path comes from the agent's own status, never from the renderer.
  ipcMain.handle(
    REVEAL_PI_PROVIDERS_CHANNEL,
    async (): Promise<{ revealed: boolean }> => {
      const status = await core.runtimes.getPiProvidersStatus();
      if (status.found) {
        shell.showItemInFolder(status.path);
        return { revealed: true };
      }
      try {
        if (!(await stat(status.agentDir)).isDirectory()) {
          return { revealed: false };
        }
      } catch {
        return { revealed: false };
      }
      return { revealed: (await shell.openPath(status.agentDir)) === "" };
    },
  );

  handleTraced(
    PICK_PI_AGENT_DIR_CHANNEL,
    async (event): Promise<PickPiAgentDirResult> => {
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      const current = await core.runtimes.getPiProvidersStatus();
      const options: OpenDialogOptions = {
        title: "Choose Pi Agent Folder",
        buttonLabel: "Choose",
        defaultPath: current.agentDir,
        properties: ["openDirectory", "showHiddenFiles"],
      };
      const selection = parentWindow
        ? await dialog.showOpenDialog(parentWindow, options)
        : await dialog.showOpenDialog(options);
      const folder = selection.filePaths[0];
      if (selection.canceled || !folder) return {};
      return {
        status: await setPiProviders(core, {
          enabled: current.enabled,
          agentDir: folder,
        }),
      };
    },
  );

  ipcMain.handle(
    OPEN_ATTACHMENT_CHANNEL,
    async (_event, request: unknown): Promise<OpenAttachmentResult> => {
      const { path: attachmentPath } =
        OpenAttachmentRequestSchema.parse(request);
      const metadata = await stat(attachmentPath);
      if (!metadata.isFile() && !metadata.isDirectory()) {
        return { opened: false, error: "Attachment is not a file or folder." };
      }
      const error = await shell.openPath(attachmentPath);
      return error ? { opened: false, error } : { opened: true };
    },
  );

  handleTraced(
    PICK_PROJECT_FOLDERS_CHANNEL,
    async (event, request: unknown): Promise<PickProjectFoldersResult> => {
      const { mode } = PickProjectFoldersRequestSchema.parse(request);
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      const options: OpenDialogOptions = {
        title:
          mode === "default" ? "Choose Default Folder" : "Add Context Folders",
        buttonLabel: mode === "default" ? "Choose" : "Add",
        properties: [
          "openDirectory",
          ...(mode === "context" ? (["multiSelections"] as const) : []),
          "createDirectory",
          "promptToCreate",
        ],
      };
      const selection = parentWindow
        ? await dialog.showOpenDialog(parentWindow, options)
        : await dialog.showOpenDialog(options);

      if (selection.canceled) return { folders: [] };
      return {
        folders: selection.filePaths.map((folderPath) => ({
          access: "read-write",
          id: randomUUID(),
          name: path.basename(folderPath),
          path: folderPath,
        })),
      };
    },
  );

  ipcMain.handle(
    EXPORT_SESSION_CHANNEL,
    async (event, request: unknown): Promise<ExportSessionResult> => {
      const { projectId, sessionId } =
        ProjectSessionRequestSchema.parse(request);
      const document = await core.runtimes.exportSession(
        event.sender.id,
        projectId,
        sessionId,
      );
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      if (!parentWindow) return { saved: false };
      const result = await dialog.showSaveDialog(parentWindow, {
        defaultPath: document.fileName,
        filters: [{ name: "Markdown", extensions: ["md"] }],
        properties: ["createDirectory", "showOverwriteConfirmation"],
      });
      if (result.canceled || !result.filePath) return { saved: false };

      await writeFile(result.filePath, document.markdown, "utf8");
      return { path: result.filePath, saved: true };
    },
  );

  ipcMain.handle(
    SAVE_ARTIFACT_VERSION_CHANNEL,
    async (event, request: unknown): Promise<SaveArtifactVersionResult> => {
      const {
        projectId,
        sessionId,
        path: filePath,
        version,
      } = ArtifactVersionRequestSchema.parse(request);
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      if (!parentWindow) return { saved: false };
      const copy = await core.runtimes.openArtifactVersion(
        event.sender.id,
        projectId,
        sessionId,
        filePath,
        version,
      );
      const result = await dialog.showSaveDialog(parentWindow, {
        defaultPath: path.basename(filePath),
        properties: ["createDirectory", "showOverwriteConfirmation"],
      });
      if (result.canceled || !result.filePath) return { saved: false };

      await copyFile(copy, result.filePath);
      return { path: result.filePath, saved: true };
    },
  );

  ipcMain.handle(
    SAVE_EXPORTED_FILE_CHANNEL,
    async (event, request: unknown): Promise<SaveExportedFileResult> => {
      const { fileName, data } = SaveExportedFileRequestSchema.parse(request);
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      if (!parentWindow) return { saved: false };
      const result = await dialog.showSaveDialog(parentWindow, {
        defaultPath: path.basename(fileName),
        filters: exportedFileFilters(fileName),
        properties: ["createDirectory", "showOverwriteConfirmation"],
      });
      if (result.canceled || !result.filePath) return { saved: false };

      await writeFile(result.filePath, data);
      return { path: result.filePath, saved: true };
    },
  );

  async function handleProjectFileDrag(
    event: IpcMainEvent,
    request: unknown,
  ): Promise<void> {
    try {
      const entry = ProjectEntryReferenceSchema.parse(request);
      const filePath = core.runtimes.projectEntryPathForNativeDrag(
        event.sender.id,
        entry,
      );
      await startProjectFileDrag(event.sender, filePath, (file, options) =>
        app.getFileIcon(file, options),
      );
    } catch (error) {
      console.error("Failed to start project file drag.", error);
    }
  }

  ipcMain.on(
    START_PROJECT_FILE_DRAG_CHANNEL,
    (event, request: unknown): void => {
      void handleProjectFileDrag(event, request);
    },
  );

  ipcMain.on(
    START_PRESENTED_FILE_DRAG_CHANNEL,
    (event, request: unknown): void => {
      startPresentedFileDrag(
        event.sender,
        request,
        (filePath) =>
          core.presentedFilePath(event.sender.id, { path: filePath }),
        (file, options) => app.getFileIcon(file, options),
      ).catch((error: unknown) => {
        console.error("Failed to start presented file drag.", error);
      });
    },
  );
}

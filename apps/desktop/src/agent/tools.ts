import { createHash, randomUUID } from "node:crypto";
import { createSandboxFileIO, withFileExecutionSignal } from "./sandbox/files";
import { constants } from "node:fs";
import {
  access,
  mkdir,
  open,
  readFile,
  realpath,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import type { TSchema } from "typebox";
import {
  createBashToolDefinition,
  createEditToolDefinition,
  createLocalBashOperations,
  createPowerShellToolDefinition,
  createReadToolDefinition,
  createWriteToolDefinition,
  defineTool,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { Static } from "typebox";
import {
  ASK_USER_QUESTION_DESCRIPTION,
  ASK_USER_QUESTION_PROMPT_GUIDELINES,
  ASK_USER_QUESTION_PROMPT_SNIPPET,
  ASK_USER_QUESTION_TOOL_NAME,
  AskUserQuestionParamsSchema,
  buildAskUserQuestionToolResult,
  MAX_TIMEOUT_SECONDS,
  normalizeAskUserQuestionParams,
  resolveAskUserQuestionSubmission,
  validateAskUserQuestion,
  type AskUserQuestionParams,
  type AskUserQuestionSubmission,
} from "@pine/rpiv-ask-user-question";
import type { AgentFolderGrant, AgentSessionLocation } from "./protocol";
import { REQUEST_FOLDER_ACCESS_TOOL_NAME } from "../shared/folderAccess";
import { usableFolderGrants } from "./folderAccess";
import {
  createFolderAccessToolDefinition,
  type PineFolderAccessContext,
} from "./folderAccessTool";
import { canonicalFolderGrants } from "./runtime/attached-projects";
import {
  UI_PRESENT_FILE_TOOL_NAME,
  UI_SUBMIT_ARTIFACT_TOOL_NAME,
} from "../shared/agent";
import {
  MAX_FILE_REVEAL_HIGHLIGHTS,
  MAX_TEXT_PREVIEW_BYTES,
  countPreviewLines,
  decodePreviewText,
  type FileLineRange,
  type FileReveal,
  type FilePresentationDisplay,
} from "../shared/projectFiles";
import { PROJECT_TEMPORARY_DIRECTORY } from "../shared/projects";
import {
  documentPreviewExtensions,
  previewExtension,
  videoPreviewExtensions,
} from "../shared/previewFormats";
import {
  createNativeBashEnvironment,
  resolveLoginPath,
  resolveUserBunPath,
  createSessionPowerShell,
  sandboxShell,
  type SandboxShellKind,
  type SessionPowerShell,
} from "./bash-env";
import {
  createScopedBashOperations,
  SandboxCommandPermissionError,
} from "./bash-execution";
import {
  PineToolAccessPolicy,
  PineAttachedPathAccess,
  PathAccessDeniedError,
  preserveAccessDenial,
} from "./tool-access-policy";
export {
  PineToolAccessPolicy,
  PineAttachedPathAccess,
} from "./tool-access-policy";
export {
  SandboxCommandPermissionError,
  hasPermissionDiagnostic,
  mentionsSystemTemporaryPath,
} from "./bash-execution";
import type { ToolGate } from "./gate";
import type { PineApprovalMode } from "../shared/agent";
import type {
  PineImageModelSelection,
  PineVideoModelSelection,
} from "../shared/models";
import type { OctavoServices } from "./octavoServices";
import { resolveImageReference } from "./media/image-input";
import {
  createReadMediaTool,
  type ReadMediaToolOptions,
} from "./media/native-media";
import type {
  VideoDecodeRequest,
  VideoDecodeResult,
} from "../shared/videoDecode";
import {
  createWebToolDefinitions,
  type WebToolFactoryOptions,
} from "./webTools";
import type { WebClient } from "./webClient";
import { createMediaGenerationToolDefinitions } from "./media/tools";
import { createTodoToolDefinition } from "./todoTool";
import {
  createWorkspaceToolDefinitions,
  type PineWorkspaceToolContext,
} from "./workspaceTools";
import {
  createSessionToolDefinitions,
  type PineSessionToolContext,
} from "./sessionTools";
import { createProjectToolDefinitions } from "./projectTools";
import { createDatetimeToolDefinition } from "./datetimeTool";
import { createReportProgressToolDefinition } from "./reportProgressTool";
import { createSubmitArtifactToolDefinition } from "./submitArtifactTool";
import { createFffToolDefinitions, FffIndexPool } from "./fffTools";
import {
  createWorkbenchToolDefinitions,
  type PineWorkbenchToolContext,
} from "./workbenchTools";
import {
  createGuideToolDefinitions,
  type PineGuideToolContext,
} from "./guideTools";
import {
  BackgroundTaskRegistry,
  type BackgroundTaskRegistryOptions,
} from "@pine/pi-background-tasks/registry";
import {
  APPROVAL_UNAVAILABLE_MESSAGE,
  createBackgroundTaskToolDefinitions,
} from "./backgroundTaskTools";
import { createNativePowerShellOperations } from "./native-powershell";
import { createShellReviewEnvironment } from "./shell-review-environment";
import {
  FOREGROUND_SOFT_LIMIT_SECONDS,
  type ForegroundPromoter,
  MovedToBackgroundError,
  movedToBackgroundResult,
  runInShellCall,
  withForegroundPromotion,
} from "./foreground-promotion";

interface FileIO {
  access(path: string, mode: number): Promise<void>;
  readFile(path: string): Promise<Buffer>;
  readHeader(path: string): Promise<Buffer>;
  writeFile(path: string, content: string): Promise<void>;
  mkdir(path: string): Promise<void>;
}

const nativeFileIO: FileIO = {
  access,
  readFile: (targetPath: string) => readFile(targetPath),
  readHeader: async (targetPath: string) => {
    const file = await open(targetPath, "r");
    try {
      const buffer = Buffer.alloc(12);
      const { bytesRead } = await file.read(buffer, 0, 12, 0);
      return buffer.subarray(0, bytesRead);
    } finally {
      await file.close();
    }
  },
  writeFile: (targetPath: string, content: string) =>
    writeFile(targetPath, content, "utf8"),
  mkdir: (targetPath: string) =>
    mkdir(targetPath, { recursive: true }).then(() => undefined),
};

function imageMimeType(bytes: Buffer): string | null {
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")))
    return "image/png";
  if (bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")))
    return "image/jpeg";
  const signature = bytes.toString("ascii");
  if (signature.startsWith("GIF87a") || signature.startsWith("GIF89a"))
    return "image/gif";
  if (signature.startsWith("RIFF") && signature.slice(8, 12) === "WEBP")
    return "image/webp";
  if (signature.startsWith("BM")) return "image/bmp";
  return null;
}

function createReadOperations(policy: PineToolAccessPolicy, io = nativeFileIO) {
  return {
    access: async (targetPath: string) =>
      io.access(await policy.authorize(targetPath, "read"), constants.R_OK),
    detectImageMimeType: async (targetPath: string) =>
      imageMimeType(
        await io.readHeader(await policy.authorize(targetPath, "read")),
      ),
    readFile: async (targetPath: string) =>
      io.readFile(await policy.authorize(targetPath, "read")),
  };
}

function createEditOperations(policy: PineToolAccessPolicy, io = nativeFileIO) {
  return {
    access: async (targetPath: string) =>
      io.access(
        await policy.authorize(targetPath, "write"),
        constants.R_OK | constants.W_OK,
      ),
    readFile: async (targetPath: string) =>
      io.readFile(await policy.authorize(targetPath, "write")),
    writeFile: async (targetPath: string, content: string) =>
      io.writeFile(await policy.authorize(targetPath, "write"), content),
  };
}

function createWriteOperations(
  policy: PineToolAccessPolicy,
  io = nativeFileIO,
) {
  return {
    mkdir: async (targetPath: string) =>
      io.mkdir(
        await policy.authorize(targetPath, "write", { allowMissing: true }),
      ),
    writeFile: async (targetPath: string, content: string) =>
      io.writeFile(
        await policy.authorize(targetPath, "write", { allowMissing: true }),
        content,
      ),
  };
}

/** Returned when a reviewer denies a call without giving a reason. */
const CALL_DENIED_MESSAGE =
  "This call was denied and did not run. Do not repeat it unchanged.";

/**
 * Wrap a file-mutating tool with the approval gate: Let Me Review mode confirms before
 * every call, and an authorize denial (outside grants / read-only) escalates
 * to the gate, whose allowance re-runs the call with permissive operations.
 */
function gateFileTool<TParams extends TSchema, TDetails, TState>(
  tool: ToolDefinition<TParams, TDetails, TState>,
  permissive: ToolDefinition<TParams, TDetails, TState>,
  getGate: () => ToolGate | null,
  getApprovalMode: () => PineApprovalMode,
): ToolDefinition<TParams, TDetails, TState> {
  return {
    ...tool,
    execute: async (toolCallId, inputParams, signal, onUpdate, ctx) => {
      const params = structuredClone(inputParams);
      if (getApprovalMode() === "YOLO") {
        return permissive.execute(toolCallId, params, signal, onUpdate, ctx);
      }
      const gate = getGate();
      if (!gate) {
        if (getApprovalMode() === "let-me-review") {
          throw new Error(APPROVAL_UNAVAILABLE_MESSAGE);
        }
        return withFileExecutionSignal(signal, () =>
          tool.execute(toolCallId, params, signal, onUpdate, ctx),
        );
      }
      const targetPath = (params as { path?: unknown }).path;
      const subject = typeof targetPath === "string" ? targetPath : undefined;
      const pre = await gate.reviewFileCall({
        toolCallId,
        toolName: tool.name,
        path: subject,
        signal,
      });
      if (pre.kind === "deny") {
        throw new Error(pre.reason ?? CALL_DENIED_MESSAGE);
      }
      if (signal?.aborted) throw new Error("aborted");
      try {
        return await preserveAccessDenial(() =>
          withFileExecutionSignal(signal, () =>
            tool.execute(toolCallId, params, signal, onUpdate, ctx),
          ),
        );
      } catch (error) {
        if (!(error instanceof PathAccessDeniedError)) throw error;
        const decision = await gate.reviewDenial("authorize", {
          toolCallId,
          toolName: tool.name,
          subject: subject ?? "",
          evidence: error instanceof Error ? error.message : String(error),
          signal,
        });
        if (decision.kind === "allow") {
          if (signal?.aborted) throw new Error("aborted");
          return await permissive.execute(
            toolCallId,
            params,
            signal,
            onUpdate,
            ctx,
          );
        }
        throw new Error(
          decision.reason ??
            (error instanceof Error ? error.message : String(error)),
        );
      }
    },
  };
}

export interface PineToolPermissionContext {
  /** The PowerShell this session runs on Windows, as the model was told. */
  powerShell?: SessionPowerShell;
  /** Media generation beyond the project sandbox: activation, credentials, and the picked image model. */
  mediaGeneration?: PineMediaGenerationContext;
  getApprovalMode(): PineApprovalMode;
  getGate(): ToolGate | null;
  /** Managed Skill directories become writable only while Skill Authoring is active. */
  getSkillAuthoringFolders?: () => readonly AgentFolderGrant[];
  /** Folders of the projects the user attached to the conversation. */
  getAttachedProjectFolders?: () => readonly AgentFolderGrant[];
  /** Gives the session `request_folder_access`. */
  folderAccess?: PineFolderAccessContext;
  /** The web service the session may use; undefined while none is set up. */
  getWebClient?: () => WebClient | undefined;
  requestQuestionnaire?: (
    toolCallId: string,
    params: AskUserQuestionParams,
    signal?: AbortSignal,
  ) => Promise<AskUserQuestionSubmission>;
  /** Presents a file in the sidebar or the main content previewer. */
  presentFile?: (
    toolCallId: string,
    filePath: string,
    reveal?: FileReveal,
    display?: FilePresentationDisplay,
  ) => void;
  /** Gives the session the `ui_workbench_*` tools. */
  workbench?: PineWorkbenchToolContext;
  /** Gives the session `ui_open_guide`. */
  guide?: PineGuideToolContext;
  /** Listing the user's projects and moving the session between them. */
  workspace?: Omit<
    PineWorkspaceToolContext,
    "requestQuestionnaire" | "currentProject" | "getApprovalMode"
  >;
  /** Gives the session the `ui_session_*` and `ui_project_*` management tools. */
  sessions?: Omit<PineSessionToolContext, "getApprovalMode">;
  /** Gives the session `bg_run` and the other background task tools. */
  backgroundTasks?: PineBackgroundTaskContext;
  /** Lets `read_media` read video; the desktop decodes it, the headless server cannot. */
  decodeVideo?: (
    request: VideoDecodeRequest,
    signal?: AbortSignal,
  ) => Promise<VideoDecodeResult>;
  /** Makes room in the conversation for a recording that does not fit. */
  compactForAudio?: ReadMediaToolOptions["compactForAudio"];
}

export interface PineBackgroundTaskContext {
  onChange(): void;
  sendCompletionNotification: BackgroundTaskRegistryOptions["sendCompletionNotification"];
  /** Receives the session's registry so the runtime can list and stop tasks. */
  attach(registry: BackgroundTaskRegistry): void;
  /** Moves running shell calls to the background when the user sends now. */
  promoter?: ForegroundPromoter;
}

export interface PineMediaGenerationContext {
  /** Enables the hidden media tools for the live session. */
  activate(): void;
  /** Resolves the OpenRouter credential; undefined when it is not configured. */
  resolveOpenRouterApiKey(): Promise<string | undefined>;
  /** Resolves the ChatGPT (OpenAI Codex) access token; undefined when signed out. */
  resolveChatGptAccessToken?(): Promise<string | undefined>;
  /** Media models selected in Pine settings. */
  videoModelSelection?():
    | Promise<PineVideoModelSelection | undefined>
    | PineVideoModelSelection
    | undefined;
  /** Octavo's image and video models; undefined while signed out. */
  octavo?(): OctavoServices | undefined;
  imageModelSelection?():
    | Promise<PineImageModelSelection | undefined>
    | PineImageModelSelection
    | undefined;
}

/**
 * Resolves a presented file's line targets against the file the preview will
 * show. Lines only make sense for files the previewer shows as text; targets
 * that do not fit the file are dropped rather than failing the call, and the
 * returned notes tell the agent what was left out.
 */
async function resolveFileReveal(
  filePath: string,
  size: number,
  params: {
    line?: number;
    highlight_lines?: { start: number; end?: number }[];
  },
): Promise<{ reveal?: FileReveal; ignored: string[] }> {
  const requested = (params.highlight_lines ?? []).map(({ start, end }) => ({
    start,
    end: end ?? start,
  }));
  if (params.line === undefined && !requested.length) return { ignored: [] };
  const extension = previewExtension(filePath);
  const text =
    !documentPreviewExtensions.has(extension) &&
    !videoPreviewExtensions.has(extension) &&
    size <= MAX_TEXT_PREVIEW_BYTES
      ? decodePreviewText(await readFile(filePath))
      : null;
  if (!text)
    return {
      ignored: [
        "line and highlight_lines, because they only apply to files previewed as text (UTF-8 or UTF-16, up to 2 MB)",
      ],
    };
  const lineCount = countPreviewLines(text.text);
  const lines = `${lineCount} line${lineCount === 1 ? "" : "s"}`;
  const ignored: string[] = [];
  const highlights: FileLineRange[] = [];
  for (const { start, end } of requested) {
    if (end < start)
      ignored.push(`highlight ${start}-${end}, which ends before it starts`);
    else if (start > lineCount)
      ignored.push(
        `highlight ${start === end ? start : `${start}-${end}`}, past the end of the file (${lines})`,
      );
    else highlights.push({ start, end: Math.min(end, lineCount) });
  }
  let line = params.line;
  if (line !== undefined && line > lineCount) {
    ignored.push(`line ${line}, past the end of the file (${lines})`);
    line = undefined;
  }
  highlights.sort((a, b) => a.start - b.start);
  if (line === undefined && !highlights.length) return { ignored };
  return {
    reveal: { line: line ?? highlights[0]?.start ?? 1, highlights },
    ignored,
  };
}

/** Search indexes are costly to build, so sessions in this process share them. */
const fffIndexPool = new FffIndexPool();

/**
 * The project's scratch directory, created on first use: the shell's TMPDIR.
 * It differs per project, so it reaches the model in the workspace notice
 * rather than in a tool description, which would split the cached prefix.
 */
export async function projectTemporaryDirectory(
  location: Pick<AgentSessionLocation, "cwd" | "sessionsRoot">,
): Promise<string> {
  const directory = path.join(
    path.dirname(location.sessionsRoot),
    PROJECT_TEMPORARY_DIRECTORY,
    createHash("sha256")
      .update(await realpath(location.cwd))
      .digest("hex")
      .slice(0, 24),
  );
  await mkdir(directory, { recursive: true });
  return realpath(directory);
}

/** Which shell ordinary bash really runs, and where its syntax surprises. */
const SANDBOXED_SHELL_GUIDANCE: Record<SandboxShellKind, string> = {
  powershell: "The shell is PowerShell without a profile.",
  zsh: "The shell is zsh with no user startup files, whatever the tool's name suggests. Unlike bash, it aborts a command whose glob matches nothing, does not split unquoted variables into words, and numbers array elements from 1.",
  bash: "The shell is bash with no user startup files.",
};

/** pi names the shell after the tool; name the one Pine actually runs. */
function describeShellTool(
  description: string,
  kind: SandboxShellKind,
): string {
  return kind === "zsh"
    ? description.replace("Execute a bash command", "Execute a zsh command")
    : description;
}

export async function createPineToolDefinitions(
  location: AgentSessionLocation,
  gate?: ToolGate | null,
  attachedPaths?: PineAttachedPathAccess,
  permissions?: PineToolPermissionContext,
): Promise<ToolDefinition[]> {
  const getApprovalMode = () =>
    permissions?.getApprovalMode() ?? location.approvalMode ?? "auto-approve";
  const getGate = () => permissions?.getGate() ?? gate ?? null;
  const isWindows = process.platform === "win32";
  const shellName = isWindows ? "powershell" : "bash";
  const privilegedShellName = isWindows
    ? "privileged_powershell"
    : "privileged_bash";
  const canonicalBashTemporaryDirectory =
    await projectTemporaryDirectory(location);
  /** Attached projects and what the user opened, as both are now. */
  const conversationFolders = (): readonly AgentFolderGrant[] => [
    ...(permissions?.getAttachedProjectFolders?.() ?? []),
    ...(permissions?.folderAccess
      ? usableFolderGrants(
          permissions.folderAccess.getState().granted,
          permissions.folderAccess.places,
        )
      : []),
  ];
  const policy = await PineToolAccessPolicy.create(
    location.cwd,
    [
      {
        access: "read-write",
        path: canonicalBashTemporaryDirectory,
      },
      ...location.folders,
    ],
    attachedPaths,
    () => [
      ...(permissions?.getSkillAuthoringFolders?.() ?? []),
      ...conversationFolders(),
    ],
  );
  // Permissive twin used to re-run a call the gate approved beyond the grants.
  const permissivePolicy = PineToolAccessPolicy.permissive(location.cwd);
  const loginPath = await resolveLoginPath();
  // Bun's standalone installer puts a single executable in HOME. Grant that
  // exact executable (and its canonical target), never its parent directory.
  const bunPath = resolveUserBunPath(os.homedir());
  const canonicalBunPath = await realpath(bunPath).catch(() => null);
  const runtimeFiles = [
    ...(canonicalBunPath ? [bunPath, canonicalBunPath] : []),
    process.execPath,
    await realpath(process.execPath),
    // Electron's Windows Node mode loads ICU and runtime data beside the exe.
    // Grant this once for all ordinary tools so shell and file calls can share
    // one persistent SRT authority snapshot.
    ...(isWindows ? [path.dirname(process.execPath)] : []),
  ];
  // An automation run's secrets reach shell commands only; tool results are
  // redacted before the model sees them.
  const automationEnv: Record<string, string> = Object.fromEntries(
    (location.automation?.secrets ?? []).map((secret) => [
      secret.env,
      secret.value,
    ]),
  );
  const automationShell = location.automation
    ? { env: automationEnv, allowedDomains: location.automation.network }
    : undefined;
  const powerShell = isWindows
    ? (permissions?.powerShell ?? createSessionPowerShell())
    : undefined;
  const nativeShellOperations = powerShell
    ? await createNativePowerShellOperations(powerShell)
    : createLocalBashOperations();
  const describeShellEnvironment = createShellReviewEnvironment({
    powerShell,
    cwd: location.cwd,
    projectRoots: () => [
      ...location.folders.map((folder) => folder.path),
      ...conversationFolders().map((folder) => folder.path),
    ],
    temporaryDirectory: canonicalBashTemporaryDirectory,
    loginPath,
    extraEnv: automationEnv,
  });
  const sandboxFiles = createSandboxFileIO(
    policy,
    canonicalBashTemporaryDirectory,
    loginPath,
    runtimeFiles,
    powerShell,
  );

  // Set once background tasks are wired below; until then, and in sessions
  // without them, shell calls simply wait for their command.
  let backgroundRegistry: BackgroundTaskRegistry | null = null;
  const getBackgroundRegistry = () => backgroundRegistry;

  // Approval changes authority, not the user's shell environment.
  const nativeShellTool = (
    isWindows ? createPowerShellToolDefinition : createBashToolDefinition
  )(location.cwd, {
    operations: withForegroundPromotion(nativeShellOperations, {
      getRegistry: getBackgroundRegistry,
      privileged: true,
      promoter: permissions?.backgroundTasks?.promoter,
    }),
    spawnHook: (context) => ({
      ...context,
      env: {
        ...createNativeBashEnvironment(context.env, loginPath, location.cwd),
        ...automationEnv,
      },
    }),
  });

  const readTool = createReadToolDefinition(location.cwd, {
    operations: createReadOperations(policy, sandboxFiles),
  });
  const editTool = createEditToolDefinition(location.cwd, {
    operations: createEditOperations(policy, sandboxFiles),
  });
  const writeTool = createWriteToolDefinition(location.cwd, {
    operations: createWriteOperations(policy, sandboxFiles),
  });
  const permissiveEditTool = createEditToolDefinition(location.cwd, {
    operations: createEditOperations(permissivePolicy),
  });
  const permissiveWriteTool = createWriteToolDefinition(location.cwd, {
    operations: createWriteOperations(permissivePolicy),
  });
  const permissiveReadTool = createReadToolDefinition(location.cwd, {
    operations: createReadOperations(permissivePolicy),
  });

  const gatedReadTool = gateFileTool(
    readTool,
    permissiveReadTool,
    getGate,
    getApprovalMode,
  );
  const fffTools = createFffToolDefinitions(policy, fffIndexPool);
  const permissiveFffTools = createFffToolDefinitions(
    permissivePolicy,
    fffIndexPool,
  );
  const gatedFffTools = fffTools.map((tool, index) =>
    gateFileTool(
      tool,
      permissiveFffTools[index] ?? tool,
      getGate,
      getApprovalMode,
    ),
  );

  const gatedEditTool = gateFileTool(
    editTool,
    permissiveEditTool,
    getGate,
    getApprovalMode,
  );
  const gatedWriteTool = gateFileTool(
    writeTool,
    permissiveWriteTool,
    getGate,
    getApprovalMode,
  );

  const shellTool = (
    isWindows ? createPowerShellToolDefinition : createBashToolDefinition
  )(location.cwd, {
    operations: withForegroundPromotion(
      createScopedBashOperations(
        policy,
        canonicalBashTemporaryDirectory,
        loginPath,
        runtimeFiles,
        automationShell,
        powerShell,
      ),
      {
        getRegistry: getBackgroundRegistry,
        privileged: false,
        promoter: permissions?.backgroundTasks?.promoter,
      },
    ),
  });

  // Rebuild the bash tool with a required `description` field so the agent
  // must state what each command does. The original execute handles the
  // command/timeout args and ignores the extra description, so we forward
  // straight to it.
  const pineShellParams = Type.Object({
    // First property on purpose: models emit keys in schema order, so the
    // description streams in before the command and can render immediately.
    description: Type.String({
      description:
        "What this command does, as a short imperative phrase. The user reads it in the transcript, so write it in the language the user is using and for the reader the user profile describes: for a general user, say what it does for them in everyday words, without program names or command terms. Write this argument first, before command, so the user sees the intent while the call streams in.",
    }),
    command: Type.String({
      description:
        "The command to run, written for the shell this tool's description names.",
    }),
    timeout: Type.Optional(
      Type.Number({
        description: `Hard limit in seconds; the command is stopped when it runs longer. Separately, a command still running after ${FOREGROUND_SOFT_LIMIT_SECONDS} seconds moves to the background, where this limit still applies.`,
      }),
    ),
  });
  const sandboxGuidance = ` It runs in Pine's project sandbox. It can read shared project folders, user-attached files and directories, this project's temporary directory, and installed system, application and toolchain runtime files; ancestor directories can be listed for toolchain discovery, which does not expose their other contents. It can write only to read-write shared folders and this project's temporary directory. Reading or listing other external paths (other folders, private configuration, unrelated projects), system temporary storage, network access, local servers, and some runtime-protected configuration files are blocked, in Auto Approve mode too. When a command needs any of these, call ${privilegedShellName} directly instead and explain the access it needs; each call needs approval.`;
  const sandboxedShellKind = sandboxShell(process.platform, powerShell).kind;
  const nativeShellGuidance =
    process.platform === "darwin"
      ? " The shell is the system's bash 3.2, which lacks bash 4 features such as associative arrays and mapfile."
      : isWindows
        ? ""
        : " The shell is bash.";
  const backgroundGuidance = permissions?.backgroundTasks
    ? ` A command still running after ${FOREGROUND_SOFT_LIMIT_SECONDS} seconds keeps running in the background: the call returns its task ID, and its completion arrives later as a background task notification.`
    : "";
  const pineShellTool = defineTool({
    ...shellTool,
    parameters: pineShellParams,
    prepareArguments: (args) => args as Static<typeof pineShellParams>,
    execute: async (toolCallId, inputParams, signal, onUpdate, ctx) => {
      const params = structuredClone(inputParams);
      // The tool stays declared in YOLO mode so a mode switch never changes
      // the tool list (and the provider's cached prompt prefix). Calls are
      // redirected to the native shell instead of running here.
      if (getApprovalMode() === "YOLO") {
        throw new Error(
          `Ordinary ${shellName} is disabled in YOLO mode; this command was not run and had no effects. Call ${privilegedShellName} with the same command and description, and use ${privilegedShellName} for every shell command while YOLO mode is active.`,
        );
      }
      const command = params.command;
      const description = params.description;
      // Let Me Review mode keeps its explicit "confirm every call" contract. Automatic
      // mode never reviews ordinary bash: the project sandbox is its complete,
      // non-escalating authority boundary.
      const currentGate = getGate();
      if (getApprovalMode() === "let-me-review" && !currentGate) {
        throw new Error(APPROVAL_UNAVAILABLE_MESSAGE);
      }
      if (currentGate && getApprovalMode() === "let-me-review") {
        const pre = await currentGate.reviewBashCommand({
          toolCallId,
          toolName: shellName,
          command,
          description,
          environment: describeShellEnvironment(command, "inside"),
          signal,
        });
        if (pre.kind === "deny") {
          throw new Error(pre.reason ?? CALL_DENIED_MESSAGE);
        }
      }

      try {
        return await runInShellCall(
          description,
          () => shellTool.execute(toolCallId, params, signal, onUpdate, ctx),
          toolCallId,
        );
      } catch (error) {
        if (error instanceof MovedToBackgroundError)
          return movedToBackgroundResult(error);
        if (error instanceof SandboxCommandPermissionError) {
          throw new Error(
            `${error.message}\n\nPermission diagnostic (not verified sandbox evidence):\n${error.outputTail.trim()}`,
          );
        }
        throw error;
      }
    },
    description: `${describeShellTool(shellTool.description, sandboxedShellKind)}${sandboxGuidance} ${SANDBOXED_SHELL_GUIDANCE[sandboxedShellKind]} The scratch directory is the project temporary directory, in the ${isWindows ? "PINE_TMPDIR" : "TMPDIR"} environment variable; Pine's workspace notice gives its absolute path. Keep diagnostic stderr visible, because it explains failures.${backgroundGuidance}`,
    promptSnippet: `${shellTool.promptSnippet}. Runs in the project sandbox; use ${privilegedShellName} directly to read or list other external paths, subject to approval`,
  });

  const privilegedShellTool =
    getGate() || getApprovalMode() === "YOLO" || permissions
      ? defineTool({
          ...nativeShellTool,
          name: privilegedShellName,
          parameters: pineShellParams,
          prepareArguments: (args) => args as Static<typeof pineShellParams>,
          execute: async (toolCallId, inputParams, signal, onUpdate, ctx) => {
            const params = structuredClone(inputParams);
            const command = params.command;
            // YOLO bypasses every Pine permission gate. Other modes require a
            // fresh review before native execution.
            if (getApprovalMode() !== "YOLO") {
              const currentGate = getGate();
              if (!currentGate) {
                throw new Error(APPROVAL_UNAVAILABLE_MESSAGE);
              }
              const decision = await currentGate.reviewPrivilegedCall({
                toolCallId,
                toolName: privilegedShellName,
                subject: command,
                description: params.description,
                evidence:
                  "The agent explicitly requested execution outside Pine's project sandbox because the required capability cannot be completed inside it.",
                environment: describeShellEnvironment(command, "outside"),
                signal,
              });
              if (decision.kind === "deny") {
                throw new Error(
                  `Approval denied before execution; the command was not started. ${decision.reason ?? "The reviewer did not allow native execution."}`,
                );
              }
            }
            if (signal?.aborted) throw new Error("aborted");
            try {
              return await runInShellCall(
                params.description,
                () =>
                  nativeShellTool.execute(
                    toolCallId,
                    params,
                    signal,
                    onUpdate,
                    ctx,
                  ),
                toolCallId,
              );
            } catch (error) {
              if (error instanceof MovedToBackgroundError)
                return movedToBackgroundResult(error);
              throw error;
            }
          },
          description: `Run a ${isWindows ? "PowerShell" : "shell"} command with the user's native permissions, outside Pine's project sandbox. Call it directly when any part of a command needs out-of-project filesystem access (reads, listings or writes), system temporary storage, network access, a local server, GUI application or external process control, or an operation that ordinary ${shellName} reported the project sandbox denied. Do not use it for normal project commands or to get past ordinary command errors.${nativeShellGuidance} Every call requires a fresh approval unless YOLO mode is active, so keep the command narrow and say in description which access outside the project it needs. When the task keeps returning to the same outside folder and you have ${REQUEST_FOLDER_ACCESS_TOOL_NAME}, request the folder with it instead.${backgroundGuidance}`,
          promptSnippet: `Run a command outside the project sandbox for external files, network, GUI or process control; each call needs approval unless YOLO mode is active`,
        })
      : null;

  const webTools: ToolDefinition[] = permissions?.getWebClient
    ? createWebToolDefinitions({
        getClient: permissions.getWebClient,
        outputDirectory: path.join(canonicalBashTemporaryDirectory, "web"),
      } satisfies WebToolFactoryOptions)
    : [];
  const requestQuestionnaire = permissions?.requestQuestionnaire;
  const presentFile = permissions?.presentFile;

  /**
   * File paths are resolved and checked by Pine's access policy before main is
   * told to show the file, so a presented file can never point the renderer at a
   * path the agent could not read itself. Paths outside the shared folders and
   * attachments raise a normal access denial, which the gate can then approve.
   */
  const createPresentFileTool = (accessPolicy: PineToolAccessPolicy) => {
    const params = Type.Object({
      path: Type.String({
        description:
          "File to show. Pass the project-relative path when the file has one; use an absolute path for files outside the shared project folders.",
      }),
      display: Type.Optional(
        Type.Union([Type.Literal("sidebar"), Type.Literal("fullscreen")], {
          default: "sidebar",
          description:
            "Where to show the file. sidebar (default): the workbench preview beside the conversation, for reference, progress, comparing with the conversation, or a file you revise with the user. fullscreen: the full previewer in a main content tab, for a finished deliverable that needs more space than the workbench, zoom or detailed reading, or when the user asks for a full preview; it takes focus only when this conversation is in the foreground.",
        }),
      ),
      line: Type.Optional(
        Type.Integer({
          minimum: 1,
          description:
            "Text files only: 1-based line to scroll into view. Defaults to the first highlighted line; set it when the user should start somewhere else.",
        }),
      ),
      highlight_lines: Type.Optional(
        Type.Array(
          Type.Object({
            start: Type.Integer({
              minimum: 1,
              description: "First line of the range, 1-based.",
            }),
            end: Type.Optional(
              Type.Integer({
                minimum: 1,
                description:
                  "Last line of the range, inclusive. Omit it for one line.",
              }),
            ),
          }),
          {
            maxItems: MAX_FILE_REVEAL_HIGHLIGHTS,
            description:
              "Text files only: line ranges to tint so the user finds the part you mean. Use it when you discuss specific lines, instead of quoting long passages.",
          },
        ),
      ),
    });
    return defineTool({
      name: UI_PRESENT_FILE_TOOL_NAME,
      label: "Present File",
      description: `Show a file to the user, in the workbench preview beside the conversation or in the full previewer in a main content tab. Previews cover text and source code; Markdown, HTML and SVG; PDF and Office/OpenDocument files (Word, Excel, PowerPoint); CSV/TSV tables; images, including HEIC, TIFF and PSD; audio and video, subject to codec support; archives; and specialized formats including EPUB, email (EML/MSG), diagrams (Mermaid, draw.io, Excalidraw), XMind, Typst, 3D/CAD (GLB, OBJ, STL, STEP, DWG), geodata (GeoJSON, KML, GPX), fonts, and datasets (SQLite, Parquet). Other formats may work too; directories, missing files and unsupported content are reported back to you.

Use it when the user asks to see a file, or when showing a file is clearer than describing it. At meaningful milestones, a real, readable intermediate result can help the user judge progress. Present only files that matter to the current request, do not make files or replace the preview just to look active, and keep the preview stable while the user may be reading it. Afterwards, say what you presented and why rather than assuming the user read it.

For a text file you can scroll to a line and tint line ranges; the preview then shows the file's source, so Markdown and HTML appear as source rather than rendered.

Presenting does not add the file to the session's artifacts. Submit deliverables with ${UI_SUBMIT_ARTIFACT_TOOL_NAME} and present the most significant one in the same step; use this tool alone for intermediate results, process views or comparisons. Presenting a path outside the shared project folders and the user's attachments needs approval, because Pine must read that path to display it.`,
      promptSnippet: `Show a file in the workbench preview (sidebar) or a full preview tab (fullscreen)`,
      parameters: params,
      prepareArguments: (args) => args as Static<typeof params>,
      execute: async (toolCallId, inputParams, signal) => {
        const requested = inputParams.path.trim();
        if (!requested) throw new Error("A file path is required.");
        const authorizedPath = await accessPolicy.authorize(
          path.resolve(location.cwd, requested),
          "read",
        );
        const metadata = await stat(authorizedPath).catch(() => null);
        if (!metadata?.isFile()) {
          throw new Error(
            `Expected a readable file, not: ${requested}. Check the path, or find the file first.`,
          );
        }
        const { reveal, ignored } = await resolveFileReveal(
          authorizedPath,
          metadata.size,
          inputParams,
        );
        if (signal?.aborted) throw new Error("aborted");
        const display = inputParams.display ?? "sidebar";
        presentFile?.(toolCallId, authorizedPath, reveal, display);
        const where = reveal
          ? ` at line ${reveal.line}${
              reveal.highlights.length
                ? `, highlighting ${reveal.highlights
                    .map(({ start, end }) =>
                      start === end ? `${start}` : `${start}-${end}`,
                    )
                    .join(", ")}`
                : ""
            }`
          : "";
        return {
          content: [
            {
              type: "text" as const,
              text: `Showing ${authorizedPath}${where} in ${display === "fullscreen" ? "a full preview tab" : "the workbench preview"}.${
                ignored.length ? ` Ignored ${ignored.join("; ")}.` : ""
              }`,
            },
          ],
          details: {
            path: authorizedPath,
            display,
            ...(reveal ? { reveal } : {}),
            // Marks a presentation made after artifacts moved to
            // ui_submit_artifact; older ones still list as artifacts.
            artifact: false,
          },
        };
      },
    });
  };

  const workspace = permissions?.workspace;
  const workspaceTools =
    workspace && requestQuestionnaire
      ? createWorkspaceToolDefinitions({
          ...workspace,
          getApprovalMode,
          requestQuestionnaire,
          currentProject: {
            name: location.projectName,
            temporaryWorkspace: location.temporaryWorkspace === true,
          },
        })
      : [];

  // An automation run never manages the user's sessions or projects.
  const sessionTools =
    permissions?.sessions && !location.automation
      ? [
          ...createSessionToolDefinitions({
            ...permissions.sessions,
            getApprovalMode,
          }),
          ...createProjectToolDefinitions(permissions.sessions),
        ]
      : [];

  const workbenchTools = permissions?.workbench
    ? createWorkbenchToolDefinitions(permissions.workbench)
    : [];
  const guideTools = permissions?.guide
    ? createGuideToolDefinitions(permissions.guide)
    : [];
  const uiPresentFileTool = presentFile
    ? gateFileTool(
        createPresentFileTool(policy),
        createPresentFileTool(permissivePolicy),
        getGate,
        getApprovalMode,
      )
    : null;
  const uiSubmitArtifactTool = presentFile
    ? createSubmitArtifactToolDefinition({
        cwd: location.cwd,
        policy,
        permissivePolicy,
        getApprovalMode,
        versionStore: location.artifactStoreRoot,
      })
    : null;
  const askUserQuestionTool = requestQuestionnaire
    ? defineTool({
        name: ASK_USER_QUESTION_TOOL_NAME,
        label: "Ask User Question",
        description: ASK_USER_QUESTION_DESCRIPTION,
        promptSnippet: ASK_USER_QUESTION_PROMPT_SNIPPET,
        promptGuidelines: [...ASK_USER_QUESTION_PROMPT_GUIDELINES],
        parameters: AskUserQuestionParamsSchema,
        prepareArguments: (args) =>
          args as Static<typeof AskUserQuestionParamsSchema>,
        execute: async (toolCallId, inputParams, signal) => {
          const params = normalizeAskUserQuestionParams(
            structuredClone(inputParams),
          );
          const validation = validateAskUserQuestion(params);
          if (!validation.ok) {
            return {
              content: [{ type: "text" as const, text: validation.message }],
              details: {
                answers: [],
                cancelled: true,
                error: validation.error,
              },
            };
          }
          const autonomous = getApprovalMode() === "autonomous";
          if (autonomous && params.timeout === undefined) {
            return {
              content: [
                {
                  type: "text" as const,
                  text: `Error: timeout (1-${MAX_TIMEOUT_SECONDS} seconds) is required in Autonomous Work mode`,
                },
              ],
              details: {
                answers: [],
                cancelled: true,
                error: "missing_timeout" as const,
              },
            };
          }
          const timeoutSeconds = autonomous ? params.timeout : undefined;
          // One controller ends the question on timeout or on the tool's own
          // abort. Both the timer and the forwarding listener are released
          // as soon as the question settles, however it settles.
          const questionController =
            timeoutSeconds === undefined ? null : new AbortController();
          let timedOut = false;
          const timer =
            questionController && timeoutSeconds !== undefined
              ? setTimeout(() => {
                  timedOut = true;
                  questionController.abort();
                }, timeoutSeconds * 1000)
              : undefined;
          const forwardAbort = () => questionController?.abort();
          if (questionController && signal) {
            if (signal.aborted) forwardAbort();
            else signal.addEventListener("abort", forwardAbort, { once: true });
          }
          let submission: AskUserQuestionSubmission;
          try {
            submission = await requestQuestionnaire(
              toolCallId,
              params,
              questionController ? questionController.signal : signal,
            );
          } finally {
            if (timer) clearTimeout(timer);
            signal?.removeEventListener("abort", forwardAbort);
          }
          const result = resolveAskUserQuestionSubmission(params, submission);
          if (timedOut && result.cancelled) {
            result.timedOut = true;
            result.timeoutSeconds = timeoutSeconds;
          }
          return buildAskUserQuestionToolResult(result, params);
        },
      })
    : null;

  const backgroundTaskContext = permissions?.backgroundTasks;
  const backgroundTaskTools: ToolDefinition[] = [];
  if (backgroundTaskContext) {
    const sandboxedOperations = createScopedBashOperations(
      policy,
      canonicalBashTemporaryDirectory,
      loginPath,
      runtimeFiles,
      automationShell,
      powerShell,
    );
    const registry = new BackgroundTaskRegistry({
      cwd: location.cwd,
      // Inside the project's temporary directory, so read and sandboxed
      // shell can open the full output.
      outputDirectory: path.join(
        canonicalBashTemporaryDirectory,
        "background-tasks",
        randomUUID(),
      ),
      executor: (privileged) =>
        privileged
          ? {
              exec: (command, cwd, options) =>
                nativeShellOperations.exec(command, cwd, {
                  ...options,
                  env: {
                    ...createNativeBashEnvironment(
                      { ...process.env },
                      loginPath,
                      location.cwd,
                    ),
                    ...automationEnv,
                  },
                }),
            }
          : sandboxedOperations,
      onChange: () => backgroundTaskContext.onChange(),
      ...(backgroundTaskContext.sendCompletionNotification
        ? {
            sendCompletionNotification:
              backgroundTaskContext.sendCompletionNotification,
          }
        : {}),
    });
    backgroundTaskContext.attach(registry);
    backgroundRegistry = registry;
    backgroundTaskTools.push(
      ...createBackgroundTaskToolDefinitions({
        registry,
        getApprovalMode,
        getGate,
        sandboxAvailable: !isWindows,
        shellName,
        describeEnvironment: describeShellEnvironment,
      }),
    );
  }

  const mediaGeneration = permissions?.mediaGeneration;
  const activateMediaGeneration = mediaGeneration
    ? () => mediaGeneration.activate()
    : undefined;
  const imageModelSelection = mediaGeneration?.imageModelSelection
    ? () => mediaGeneration.imageModelSelection?.()
    : undefined;
  const mediaTools = createMediaGenerationToolDefinitions({
    activateMediaGeneration,
    authorizeWrite: (targetPath) =>
      policy.authorize(targetPath, "write", { allowMissing: true }),
    cwd: location.cwd,
    getApprovalMode,
    getGate,
    imageModelSelection,
    videoModelSelection: () => mediaGeneration?.videoModelSelection?.(),
    octavo: () => mediaGeneration?.octavo?.(),
    videoAgentDir: location.agentDir,
    readVideoReferenceFile: async (target) =>
      readFile(await policy.authorize(target, "read")),
    videoJobsDirectory: path.join(location.sessionsRoot, "video-jobs"),
    outputDirectory: path.join(canonicalBashTemporaryDirectory, "media"),
    resolveApiKey: () =>
      mediaGeneration?.resolveOpenRouterApiKey() ?? Promise.resolve(undefined),
    resolveChatGptAccessToken: () =>
      mediaGeneration?.resolveChatGptAccessToken?.() ??
      Promise.resolve(undefined),
    resolveImageReference: (reference, signal) =>
      resolveImageReference(reference, {
        cwd: location.cwd,
        readFile: async (targetPath) =>
          readFile(await policy.authorize(targetPath, "read")),
        ...(signal ? { signal } : {}),
      }),
  });

  const folderAccessTool = permissions?.folderAccess
    ? createFolderAccessToolDefinition(permissions.folderAccess, {
        cwd: location.cwd,
        getApprovalMode,
        openFolders: async () => [
          ...policy.folders,
          ...(await canonicalFolderGrants([
            { id: "", name: "", folders: [...conversationFolders()] },
          ])),
        ],
        privilegedShellName,
      })
    : undefined;

  return [
    {
      ...gatedReadTool,
      description: `${gatedReadTool.description} Reads shared project files and user attachments. To read a file in another folder, use ${privilegedShellName} and explain the access it needs; each call needs approval.`,
      promptSnippet: `${gatedReadTool.promptSnippet}. For files outside shared folders and user attachments, use ${privilegedShellName} subject to approval`,
    },
    ...gatedFffTools,
    pineShellTool,
    gatedEditTool,
    gatedWriteTool,
    ...(privilegedShellTool ? [privilegedShellTool] : []),
    ...(folderAccessTool ? [folderAccessTool] : []),
    ...(uiPresentFileTool ? [uiPresentFileTool] : []),
    ...(uiSubmitArtifactTool ? [uiSubmitArtifactTool] : []),
    ...workbenchTools,
    ...guideTools,
    ...workspaceTools,
    ...sessionTools,
    ...(askUserQuestionTool ? [askUserQuestionTool] : []),
    createTodoToolDefinition(),
    createDatetimeToolDefinition(),
    createReportProgressToolDefinition(),
    ...backgroundTaskTools,
    ...webTools,
    ...mediaTools,
    createReadMediaTool({
      cwd: location.cwd,
      authorizeRead: (target) => policy.authorize(target, "read"),
      ...(permissions?.decodeVideo
        ? { decodeVideo: permissions.decodeVideo }
        : {}),
      ...(permissions?.compactForAudio
        ? { compactForAudio: permissions.compactForAudio }
        : {}),
      videoCacheDirectory: path.join(
        location.agentDir,
        "native-media",
        "videos",
      ),
    }),
  ] as ToolDefinition[];
}

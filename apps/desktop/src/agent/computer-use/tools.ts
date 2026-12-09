import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  defineTool,
  type AgentToolResult,
  type InlineExtension,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import type { ImageContent, TextContent } from "@earendil-works/pi-ai";
import { Type, type Static, type TSchema } from "typebox";
import toolSpecs from "@pine/computer-use-runtime/tool-specs.json";
import pineIdentity from "@pine/computer-use-runtime/pine-identity.json";
import type { PineApprovalMode } from "../../shared/agent";
import type { ToolGate } from "../gate";
import COMPUTER_USE_SKILL from "./SKILL.md?raw";
import { ComputerUseMcpClient } from "./mcpClient";
import {
  browserExtensionGuide,
  extensionDisconnectedHint,
  revealInFileManager,
  syncBrowserExtension,
} from "./browserExtension";

export const ACTIVATE_COMPUTER_USE_TOOL_NAME = "activate_computer_use";
export const REQUEST_COMPUTER_USE_PERMISSIONS_TOOL_NAME =
  "request_computer_use_permissions";
export const INSTALL_PINE_BROWSER_EXTENSION_TOOL_NAME =
  "install_pine_browser_extension";

interface ComputerUseToolSpec {
  name: string;
  description: string;
  inputSchema: TSchema;
}

interface McpToolResult {
  content?: unknown;
  isError?: unknown;
}

export interface ComputerUseControllerOptions {
  getApprovalMode(): PineApprovalMode;
  getGate(): ToolGate | null;
  executablePath?: string;
  /** Pine's runtime support directory; defaults to the per-platform location. */
  supportDirectory?: string;
  client?: Pick<ComputerUseMcpClient, "start" | "callTool" | "dispose">;
  /** The extension shipped with this build; defaults to the bundle's copy. */
  bundledExtensionDirectory?: string;
  /** Shows the extension folder to the user; defaults to the file manager. */
  revealDirectory?: (directory: string) => void;
}

export interface ComputerUseExtensionOptions extends ComputerUseControllerOptions {
  activated(): void;
}

const OBSERVATION_TOOLS = new Set([
  "list_apps",
  "get_app_state",
  "screenshot",
  "zoom",
  "list_displays",
  "browser_list_tabs",
  "browser_snapshot",
  "browser_read",
  "browser_screenshot",
  "browser_page_errors",
  "wait",
]);

/** Sends local files to a web page, outside the project sandbox: reviewed on every call. */
const FILE_UPLOAD_TOOL = "browser_upload_file";

function uploadPaths(params: Record<string, unknown>): string[] {
  return Array.isArray(params.paths)
    ? params.paths.filter((item): item is string => typeof item === "string")
    : [];
}

/** Local files a call would attach to a page, including inside `run_steps`; null when none. */
export function fileUploadPathsForCall(
  name: string,
  params: Record<string, unknown>,
): string[] | null {
  if (name === FILE_UPLOAD_TOOL) return uploadPaths(params);
  if (name !== "run_steps" || !Array.isArray(params.steps)) return null;
  const uploads = params.steps.filter(
    (step): step is Record<string, unknown> =>
      isRecord(step) && step.tool === FILE_UPLOAD_TOOL,
  );
  if (uploads.length === 0) return null;
  return uploads.flatMap((step) =>
    isRecord(step.args) ? uploadPaths(step.args) : [],
  );
}

/** The vendored Munim Computer Use release; see packages/computer-use-runtime/NOTICE.md. */
export const MUNIM_COMPUTER_USE_VERSION = "0.14.1";

const nativeSpecs = toolSpecs as ComputerUseToolSpec[];
export const MUNIM_COMPUTER_USE_TOOL_NAMES = nativeSpecs.map(
  (tool) => tool.name,
);
export const COMPUTER_USE_DYNAMIC_TOOL_NAMES = [
  REQUEST_COMPUTER_USE_PERMISSIONS_TOOL_NAME,
  INSTALL_PINE_BROWSER_EXTENSION_TOOL_NAME,
  ...MUNIM_COMPUTER_USE_TOOL_NAMES,
] as const;

function defaultBundleRoot(): string {
  const resourcesPath = (process as NodeJS.Process & { resourcesPath?: string })
    .resourcesPath;
  const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resourcesPath ? path.join(resourcesPath, "pine-computer-use") : "",
    path.resolve(
      process.cwd(),
      "packages/computer-use-runtime/pine-computer-use",
    ),
    path.resolve(
      process.cwd(),
      "../../packages/computer-use-runtime/pine-computer-use",
    ),
    path.resolve(
      moduleDirectory,
      "../../../../packages/computer-use-runtime/pine-computer-use",
    ),
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

export function resolveComputerUseExecutable(): string {
  const configured = process.env.PINE_COMPUTER_USE_PATH?.trim();
  if (configured) return path.resolve(configured);
  return path.join(
    defaultBundleRoot(),
    "bin",
    process.platform === "win32"
      ? "pine-computer-use.exe"
      : "pine-computer-use",
  );
}

/**
 * Pine's support directory for the native runtime: the native-host wrapper,
 * the agent-cursor overlay app and the browser bridge socket live here, apart
 * from any standalone Munim Computer Use install.
 */
export function resolveComputerUseSupportDirectory(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  home: string = os.homedir(),
): string {
  if (platform === "darwin") {
    return path.join(
      home,
      "Library",
      "Application Support",
      "Pine",
      "computer-use",
    );
  }
  if (platform === "win32") {
    const localAppData =
      env.LOCALAPPDATA?.trim() || path.win32.join(home, "AppData", "Local");
    return path.win32.join(localAppData, "Pine", "computer-use");
  }
  const dataHome =
    env.XDG_DATA_HOME?.trim() || path.join(home, ".local", "share");
  return path.join(dataHome, "pine", "computer-use");
}

/**
 * The embedder profile that runs the vendored server under Pine's identity:
 * its own support directory, bridge socket, agent-cursor app, native-messaging
 * host and browser extension id.
 */
export function computerUseProfile(
  supportDir: string = resolveComputerUseSupportDirectory(),
): Record<string, unknown> {
  return { ...pineIdentity.profile, supportDir };
}

export function computerUseProfileArgs(supportDir?: string): readonly string[] {
  return ["--profile", JSON.stringify(computerUseProfile(supportDir))];
}

export function resolvePineBrowserExtensionDirectory(): string {
  return path.join(defaultBundleRoot(), "chrome-extension");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizedContent(value: unknown): (TextContent | ImageContent)[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((part): (TextContent | ImageContent)[] => {
    if (!isRecord(part)) return [];
    if (part.type === "text" && typeof part.text === "string") {
      return [{ type: "text", text: part.text }];
    }
    if (
      part.type === "image" &&
      typeof part.data === "string" &&
      typeof part.mimeType === "string"
    ) {
      return [{ type: "image", data: part.data, mimeType: part.mimeType }];
    }
    return [];
  });
}

function resultText(content: readonly (TextContent | ImageContent)[]): string {
  return content
    .filter((part): part is TextContent => part.type === "text")
    .map((part) => part.text)
    .join("\n");
}

function subjectForCall(name: string, params: Record<string, unknown>): string {
  const targets: string[] = [];
  if (typeof params.app === "string") targets.push(`app ${params.app}`);
  if (typeof params.tab_id === "number") {
    targets.push(`browser tab ${Math.round(params.tab_id)}`);
  }
  if (typeof params.element_id === "string") {
    targets.push(`element ${params.element_id}`);
  }
  if (typeof params.index === "number") {
    targets.push(`element index ${Math.round(params.index)}`);
  }
  if (typeof params.url === "string") targets.push(`URL ${params.url}`);
  if (typeof params.display === "number") {
    targets.push(`display ${Math.round(params.display)}`);
  }
  if (typeof params.x === "number" && typeof params.y === "number") {
    targets.push(`coordinates ${Math.round(params.x)},${Math.round(params.y)}`);
  }
  return `${name} on ${targets.length > 0 ? targets.join(", ") : "the visible desktop"}`;
}

function titleCaseToolName(name: string): string {
  return name
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

async function runHelper(
  executablePath: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(executablePath, [...args], {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => (stdout += chunk));
    child.stderr.on("data", (chunk: string) => (stderr += chunk));
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve(stdout.trim());
      else
        reject(
          new Error(stderr.trim() || stdout.trim() || `Exited with ${code}`),
        );
    });
  });
}

export class ComputerUseController {
  readonly executablePath: string;
  readonly supportDirectory: string;
  readonly bundledExtensionDirectory: string;
  /** The stable copy the user loads; see `syncBrowserExtension`. */
  readonly extensionDirectory: string;
  private readonly client: Pick<
    ComputerUseMcpClient,
    "start" | "callTool" | "dispose"
  >;
  private taskGeneration = 0;
  private nativeHostRefreshed = false;
  private authorizedMode?: PineApprovalMode;

  constructor(private readonly options: ComputerUseControllerOptions) {
    this.executablePath =
      options.executablePath ?? resolveComputerUseExecutable();
    this.supportDirectory =
      options.supportDirectory ?? resolveComputerUseSupportDirectory();
    this.bundledExtensionDirectory =
      options.bundledExtensionDirectory ??
      resolvePineBrowserExtensionDirectory();
    this.extensionDirectory = path.join(
      this.supportDirectory,
      "chrome-extension",
    );
    this.client =
      options.client ??
      new ComputerUseMcpClient(
        this.executablePath,
        computerUseProfileArgs(this.supportDirectory),
      );
  }

  async activate(
    enableTools: () => void,
  ): Promise<AgentToolResult<Record<string, unknown>>> {
    await this.client.start();
    await this.refreshInstalledNativeHost();
    const extensionAvailable = this.syncExtension();
    enableTools();
    const guide = browserExtensionGuide({
      extensionDirectory: this.extensionDirectory,
      available: extensionAvailable,
    });
    return {
      content: [
        {
          type: "text",
          text: `<computer_use_skill>\n${COMPUTER_USE_SKILL.trim()}\n</computer_use_skill>\n\n<pine_browser_extension_guide>\n${guide}\n</pine_browser_extension_guide>\n\nPine Computer Use is active for this session.`,
        },
      ],
      details: {
        backend: "munim-computer-use",
        upstreamVersion: MUNIM_COMPUTER_USE_VERSION,
        extensionDirectory: this.extensionDirectory,
        activatedToolCount: COMPUTER_USE_DYNAMIC_TOOL_NAMES.length,
      },
    };
  }

  async call(
    toolCallId: string,
    name: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<AgentToolResult<Record<string, unknown>>> {
    const generation = this.taskGeneration;
    await this.client.start();
    this.checkTask(generation, signal);
    await this.reviewAction(toolCallId, name, params, signal);
    this.checkTask(generation, signal);
    const raw = (await this.client.callTool(
      name,
      params,
      signal,
    )) as McpToolResult;
    const content = normalizedContent(raw.content);
    if (raw.isError === true) {
      const message =
        resultText(content) || `${name} failed without a message.`;
      const hint = extensionDisconnectedHint(message);
      throw new Error(hint ? `${message}\n\n${hint}` : message);
    }
    return {
      content:
        content.length > 0
          ? content
          : [{ type: "text", text: `${name} finished without output.` }],
      details: { backend: "munim-computer-use", toolName: name },
    };
  }

  async requestPermissions(
    toolCallId: string,
    signal?: AbortSignal,
  ): Promise<AgentToolResult<Record<string, unknown>>> {
    if (process.platform !== "darwin") {
      return {
        content: [
          {
            type: "text",
            text: "This platform has no permission request for Pine Computer Use. If a tool reports an access error, ask the user to check the operating system's accessibility and input permissions for Pine.",
          },
        ],
        details: { backend: "munim-computer-use" },
      };
    }
    await this.reviewAction(
      toolCallId,
      REQUEST_COMPUTER_USE_PERMISSIONS_TOOL_NAME,
      {},
      signal,
    );
    const output = await runHelper(this.executablePath, [
      ...computerUseProfileArgs(this.supportDirectory),
      "request-permissions",
    ]);
    return {
      content: [
        {
          type: "text",
          text:
            output ||
            "The permission request finished without reporting the permissions' state.",
        },
      ],
      details: { backend: "munim-computer-use" },
    };
  }

  async installBrowserExtension(
    toolCallId: string,
    signal?: AbortSignal,
  ): Promise<AgentToolResult<Record<string, unknown>>> {
    await this.reviewAction(
      toolCallId,
      INSTALL_PINE_BROWSER_EXTENSION_TOOL_NAME,
      {},
      signal,
    );
    const output = await runHelper(
      this.executablePath,
      this.nativeHostInstallArgs(),
    );
    this.nativeHostRefreshed = true;
    const available = this.syncExtension();
    if (available) {
      (this.options.revealDirectory ?? revealInFileManager)(
        this.extensionDirectory,
      );
    }
    const next = available
      ? `The extension folder is now shown in the file manager. Guide the user in words to load it with Load unpacked, as the Pine browser extension guide describes; do not drive the browser yourself. Folder: ${this.extensionDirectory}`
      : `This Pine build has no browser extension to load (${this.bundledExtensionDirectory} is missing). Tell the user the installation looks incomplete and that reinstalling Pine should restore it.`;
    return {
      content: [
        {
          type: "text",
          text: `${output}\n\nNative Messaging is registered. ${next}`,
        },
      ],
      details: { extensionDirectory: this.extensionDirectory },
    };
  }

  /**
   * Keep an already-registered browser bridge pointing at this runtime. The
   * wrapper records the executable path and Pine's profile, so an app update
   * or move would otherwise leave Chrome talking to a stale host. Only a host
   * the user approved earlier (its wrapper exists) is rewritten; first-time
   * registration still goes through `install_pine_browser_extension`.
   */
  private async refreshInstalledNativeHost(): Promise<void> {
    if (this.nativeHostRefreshed) return;
    this.nativeHostRefreshed = true;
    const wrapper = path.join(
      this.supportDirectory,
      process.platform === "win32" ? "native-host.cmd" : "native-host",
    );
    if (!existsSync(wrapper)) return;
    try {
      await runHelper(this.executablePath, this.nativeHostInstallArgs());
    } catch (error) {
      console.warn(
        `[Pine Computer Use] Could not refresh the browser bridge: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /** Refresh the stable extension copy; false when the build has none. */
  private syncExtension(): boolean {
    try {
      return syncBrowserExtension(
        this.bundledExtensionDirectory,
        this.extensionDirectory,
      );
    } catch (error) {
      console.warn(
        `[Pine Computer Use] Could not copy the browser extension: ${error instanceof Error ? error.message : String(error)}`,
      );
      return existsSync(path.join(this.extensionDirectory, "manifest.json"));
    }
  }

  private nativeHostInstallArgs(): string[] {
    return [
      ...computerUseProfileArgs(this.supportDirectory),
      "install-native-host",
      "--binary",
      this.executablePath,
    ];
  }

  dispose(): Promise<void> {
    this.resetTaskAuthorization();
    return this.client.dispose();
  }

  /** Task grants are intentionally in-memory and never restored with a session. */
  resetTaskAuthorization(): void {
    this.taskGeneration += 1;
    this.authorizedMode = undefined;
  }

  private checkTask(generation: number, signal?: AbortSignal): void {
    signal?.throwIfAborted();
    if (generation !== this.taskGeneration) {
      throw new Error(
        "Computer control authorization expired before the action ran, so it did not run. Retry it if the task still needs it.",
      );
    }
  }

  private async reviewAction(
    toolCallId: string,
    name: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<void> {
    signal?.throwIfAborted();
    const mode = this.options.getApprovalMode();
    if (mode === "YOLO" || OBSERVATION_TOOLS.has(name)) {
      return;
    }
    const setup =
      name === REQUEST_COMPUTER_USE_PERMISSIONS_TOOL_NAME ||
      name === INSTALL_PINE_BROWSER_EXTENSION_TOOL_NAME;
    if (!setup && this.authorizedMode === mode) {
      await this.reviewFileUpload(toolCallId, name, params, signal);
      return;
    }
    const gate = this.options.getGate();
    if (!gate)
      throw new Error(
        "Pine cannot ask for approval of computer control in this session, so the action did not run.",
      );
    const generation = this.taskGeneration;
    const decision = await gate.reviewPrivilegedCall({
      toolCallId,
      toolName: name,
      subject: setup
        ? subjectForCall(name, params)
        : `Control desktop applications and browser tabs for the current task. First action: ${subjectForCall(name, params)}`,
      description: setup
        ? `Use Computer Use: ${titleCaseToolName(name)}`
        : "Allow computer control for this task; confirm consequential actions when not already authorized",
      evidence: setup
        ? "This setup call changes OS permissions or browser configuration and requires its own approval."
        : "This requests task-level computer control, outside the project filesystem sandbox. Approval covers subsequent ordinary clicks, typing, scrolling, app switching, and browser navigation without further per-action reviews until the run ends or is stopped. The executing model must pause before consequential actions not already authorized by the user; there is no deterministic per-click risk filter. This grant does not cover OS permission requests or browser extension installation.",
      signal,
    });
    if (decision.kind === "deny") {
      throw new Error(
        decision.reason ?? "This Computer Use call was denied; it did not run.",
      );
    }
    this.checkTask(generation, signal);
    if (mode !== this.options.getApprovalMode()) {
      throw new Error(
        "Computer control authorization expired because the permission mode changed; the action did not run. Retry it to ask again under the new mode.",
      );
    }
    if (!setup) this.authorizedMode = mode;
    if (!setup) await this.reviewFileUpload(toolCallId, name, params, signal);
  }

  private async reviewFileUpload(
    toolCallId: string,
    name: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<void> {
    const paths = fileUploadPathsForCall(name, params);
    if (!paths) return;
    const gate = this.options.getGate();
    if (!gate)
      throw new Error(
        "Pine cannot ask for approval of computer control in this session, so the action did not run.",
      );
    const generation = this.taskGeneration;
    const decision = await gate.reviewPrivilegedCall({
      toolCallId,
      toolName: name,
      subject: `Attach local files to a web page: ${paths.length > 0 ? paths.join(", ") : "(no paths given)"}`,
      description: "Use Computer Use: Attach Files In Browser",
      evidence:
        "This stages files from this computer, outside the project filesystem sandbox, in a web page's file input, from where the site can receive them. Every file attachment needs its own approval, even during an authorized computer-control task.",
      signal,
    });
    if (decision.kind === "deny") {
      throw new Error(
        decision.reason ??
          "This file attachment was denied; no file was attached.",
      );
    }
    this.checkTask(generation, signal);
  }
}

const emptyParams = Type.Object({}, { additionalProperties: false });

function createComputerUseToolDefinitions(
  controller: ComputerUseController,
  activate: () => void,
): ToolDefinition[] {
  const activateTool = defineTool({
    name: ACTIVATE_COMPUTER_USE_TOOL_NAME,
    label: "Activate Computer Use",
    description:
      "Enable Pine's desktop and browser control tools for this session and return the instructions for using them, including the browser extension setup guide. Call it only when the task needs a graphical interface that file, shell, web or other structured tools cannot handle.",
    promptSnippet:
      "Enable desktop and browser control when a task needs a graphical interface that structured tools cannot handle",
    parameters: emptyParams,
    prepareArguments: () => ({}),
    executionMode: "sequential",
    execute: () => controller.activate(activate),
  });
  const permissionTool = defineTool({
    name: REQUEST_COMPUTER_USE_PERMISSIONS_TOOL_NAME,
    label: "Request Computer Use Permissions",
    description:
      "Ask macOS for the Accessibility and Screen Recording permissions Pine Computer Use needs, then report their current state. Call it only when a Computer Use tool reports a missing permission. It needs its own approval, separate from computer control for the task.",
    parameters: emptyParams,
    prepareArguments: () => ({}),
    executionMode: "sequential",
    execute: (toolCallId, _params, signal) =>
      controller.requestPermissions(toolCallId, signal),
  });
  const installExtensionTool = defineTool({
    name: INSTALL_PINE_BROWSER_EXTENSION_TOOL_NAME,
    label: "Install Pine Browser Extension",
    description:
      "Register Pine's Chrome native-messaging host and show the browser extension folder to the user in the file manager. This changes the user's browser configuration and needs its own approval. The user then loads the folder in Chrome themselves, guided by you in words as the Pine browser extension guide describes.",
    parameters: emptyParams,
    prepareArguments: () => ({}),
    executionMode: "sequential",
    execute: (toolCallId, _params, signal) =>
      controller.installBrowserExtension(toolCallId, signal),
  });
  const nativeTools = nativeSpecs.map((spec) =>
    defineTool({
      name: spec.name,
      label: titleCaseToolName(spec.name),
      description: spec.description,
      parameters: spec.inputSchema,
      prepareArguments: (args) =>
        (isRecord(args) ? structuredClone(args) : {}) as Static<TSchema>,
      executionMode: "sequential",
      execute: (toolCallId, params, signal) =>
        controller.call(
          toolCallId,
          spec.name,
          params as Record<string, unknown>,
          signal,
        ),
    }),
  );
  return [activateTool, permissionTool, installExtensionTool, ...nativeTools];
}

export function createComputerUseExtension(
  options: ComputerUseExtensionOptions,
): { controller: ComputerUseController; extension: InlineExtension } {
  const controller = new ComputerUseController(options);
  return {
    controller,
    extension: {
      name: "pine-computer-use",
      factory: (pi) => {
        const activate = () => {
          const active = pi.getActiveTools();
          const added = COMPUTER_USE_DYNAMIC_TOOL_NAMES.filter(
            (name) => !active.includes(name),
          );
          if (added.length > 0) {
            pi.setActiveTools([...active, ...added]);
          }
          options.activated();
        };
        for (const tool of createComputerUseToolDefinitions(
          controller,
          activate,
        )) {
          pi.registerTool(tool);
        }
      },
    },
  };
}

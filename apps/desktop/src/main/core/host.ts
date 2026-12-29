import type { AccountFlagValues } from "../../shared/accountFlags";
import type { PineAgentEvent } from "../../shared/agent";
import type { PineNetworkProxySettings } from "../../shared/networkProxy";
import type { AccountSyncStatus } from "../../shared/accountSync";
import type { AldineAccountStatus } from "../../shared/aldineAccount";
import type { PineLibraryChange } from "../../shared/projects";
import type { AccountDevice } from "@pine/account-sync";
import type { DeviceLinkRequest } from "../../shared/deviceLinks";
import type { RemoteStatus } from "../../shared/remoteControl";
import type { SessionMovesChange } from "../../shared/sessionMoves";
import type { LiveContextTarget } from "../../shared/liveContext";
import type {
  LiveContextHostOperation,
  LiveContextHostResult,
} from "../../shared/liveContextAgent";
import type { AutomationsChangedEvent } from "../../shared/automation";
import type {
  WeChatNotification,
  WeChatStatus,
} from "../../shared/wechatRemote";
import type {
  VideoDecodeRequest,
  VideoDecodeResult,
} from "../../shared/videoDecode";
import type { AccessTokenSource } from "@pine/tessera-client";
import type { NetworkProxyRoute } from "../../agent/networkProxy";
import type { AgentProcessFactory } from "../agentProcessHost";
import type {
  AutomationNotification,
  AutomationPowerEvents,
} from "../automation/service";
import type { ProjectFileNativeActions } from "../projectFileOperations";
import type { WeChatHostPorts } from "../wechat/ports";
import type { SyncedPreferences } from "../sync/settingsSource";
import type { CredentialStorage } from "../webCredentials";

/** What Pine is doing, as far as it matters for stopping it. */
export interface PineActivity {
  running: { sessionId: string; projectId: string }[];
  /** How many of `running` wait for the user's answer. */
  waiting: number;
  /** Sessions with a command running in the background. */
  tasks: number;
  automations: number;
  /** When a schedule is next due. */
  nextRunAt?: string;
}

export interface PineCloudMachine {
  /** The same for every account; each has one machine. */
  deviceId: string;
  name: string;
  accountId: string;
  syncUrl: string;
  accessToken: AccessTokenSource;
  /** Where the account's workspaces go when they are first used. */
  projectsDirectory: string;
}

/**
 * What Pine needs from the place it runs: the Electron app or the headless
 * server. Everything here is a platform capability; the application itself
 * lives in PineCore and never imports Electron.
 */
export interface PineHost {
  /** Holds settings, projects and credentials (Electron's userData). */
  dataDirectory: string;
  logsDirectory: string;
  /** The approximate-location database shipped with Pine. */
  geoipDatabasePath: string;
  version: string;
  /** The region set in the operating system (ISO 3166), when known. */
  systemRegion?: string;
  /** Runtime details recorded with diagnostics, such as the Electron version. */
  runtime: Record<string, string>;
  /**
   * Outgoing requests Pine makes itself, the way the proxy setting says.
   */
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /**
   * The same way for connections that do not go through `fetch`. Without it,
   * they go the way of this process's own requests.
   */
  proxyRoute?: () => NetworkProxyRoute | undefined;
  createAgentProcess: AgentProcessFactory;
  credentialStorage: CredentialStorage;
  /**
   * Octavo without a sign-in of its own: whoever runs this Pine provides the
   * tokens. Only where people cannot sign in here.
   */
  octavoAccess?: {
    octavoUrl: string;
    accessToken: AccessTokenSource;
  };
  /**
   * This Pine is the account's machine in the cloud. Whoever runs it says
   * whose it is and hands out what the sync service accepts, because nobody
   * signs in here.
   */
  cloud?: PineCloudMachine;
  /** The built renderer the browser interface serves, or a dev server. */
  renderer: { root: string; devUrl?: string };
  fileActions: ProjectFileNativeActions;
  /** Delivers an event to a desktop window; false once it is gone. */
  sendToClient(clientId: number, channel: string, value: unknown): boolean;
  /** The floating composer can save attachments before opening a project. */
  isQuickComposerClient?(clientId: number): boolean;
  /** Whether a desktop window with this id still exists. */
  hasClient(clientId: number): boolean;
  /** Tells desktop windows other than the source that the library changed. */
  libraryChanged(change: PineLibraryChange, sourceClientId?: number): void;
  /** Tells every desktop window which sessions are gone, to close their tabs. */
  sessionsDeleted?(sessionIds: string[]): void;
  /**
   * Sees each session event before Pine routes it, to tell the user about
   * it. The owner is undefined once no interface holds the session.
   */
  observeAgentEvent?(event: PineAgentEvent, ownerId: number | undefined): void;
  attentionNotificationsChanged?(enabled: boolean): void;
  /**
   * Routes requests that do not go through Node, such as Electron's. Called
   * as Pine starts and on every change.
   */
  networkProxyChanged?(settings: PineNetworkProxySettings): Promise<void>;
  /**
   * The system's proxies for a URL now, as Chromium lists them. Without it,
   * as on a server, the environment variables name the system's proxy.
   */
  resolveSystemProxy?(url: string): Promise<string>;
  /**
   * Asks the person at this computer whether a new device may pair for Remote
   * Control. Without it, no device can pair.
   */
  approveRemotePairing?(request: { fingerprint: string }): Promise<boolean>;
  /**
   * The newest released version Pine can install here, or undefined when it
   * cannot update itself. Remote Control compares it with the remote page.
   */
  releasedVersion?(): Promise<string | undefined>;
  /**
   * Opens an address in the system browser of the person at this computer.
   * Signing in to Aldine Account needs it, so without it there are no accounts.
   */
  openExternal?(url: string): Promise<void>;
  /** Someone signed in to or out of Aldine Account, or is about to. */
  aldineAccountChanged?(status: AldineAccountStatus): void;
  /** The account's cloud features came or went. */
  accountFlagsChanged?(flags: AccountFlagValues): void;
  /** Tells every desktop window which conversations are on other devices. */
  sessionMovesChanged?(change: SessionMovesChange): void;
  /** The session Live Context writes to, if any. */
  listeningSession?(): string | undefined;
  /**
   * Devices of the account wait for someone to agree to them, or no longer
   * do. The interfaces that are open ask by themselves.
   */
  deviceLinkRequestsChanged?(requests: DeviceLinkRequest[]): void;
  /** What this Pine runs on, for the account's devices; a desktop if left out. */
  deviceKind?: AccountDevice["kind"];
  /** Something about the account's sync changed. */
  accountSyncChanged?(status: AccountSyncStatus): void;
  /** Settings from another device of the account were applied here. */
  syncedSettingsApplied?(ids: string[]): void;
  /** The interface preferences, which follow the account; a server has none. */
  preferences?: SyncedPreferences & {
    /** Reports every change the person makes. Returns the unsubscribe. */
    onChange(listener: () => void): () => void;
  };
  /** Remote Control's pairing, devices or connections changed. */
  remoteControlChanged?(status: RemoteStatus): void;
  /** Sleep, lock and idle signals; automations' system triggers need them. */
  automationPower?: AutomationPowerEvents;
  /** Shows an automation's result or request at the OS level. */
  notifyAutomation?(notification: AutomationNotification): void;
  /** Tells every desktop window that automations, runs or approvals changed. */
  automationsChanged?(event: AutomationsChangedEvent): void;
  /** The interface language, for notifications and run prompts. */
  locale?(): "en-US" | "zh-CN";
  /**
   * The currency chosen in Pine's preferences (a currency code), or
   * undefined to follow the system. Without it, costs follow the system.
   */
  currencyPreference?(): string | undefined;
  /** WeChat remote's binding, pause state or settings changed. */
  wechatChanged?(status: WeChatStatus): void;
  /** Shows something WeChat remote did or needs at the OS level. */
  notifyWeChat?(notification: WeChatNotification): void;
  /**
   * Shows the Assistant's answer to a reminder at the OS level, when it
   * cannot go to WeChat or was set on the computer.
   */
  notifyAssistant?(notification: { title: string; body: string }): void;
  /**
   * Transcribes a WeChat voice message on this computer. Desktop only, on
   * macOS 26+ with the Live Context helper: elsewhere such a message without
   * the server's transcript is answered with `E-VOICE`.
   */
  transcribeVoice?: WeChatHostPorts["transcribeVoice"];
  /**
   * The session's Live Context, sliced for its agent. Desktop only: without
   * it no session has live context.
   */
  liveContext?(
    target: LiveContextTarget,
    operation: LiveContextHostOperation,
  ): Promise<LiveContextHostResult>;
  /**
   * Decodes a video into frames and its soundtrack for `read_media`.
   * Desktop only: without it the agent cannot read video. Aborting `signal`
   * ends the job, because the user stopped the tool.
   */
  decodeVideo?(
    request: VideoDecodeRequest,
    signal: AbortSignal,
  ): Promise<VideoDecodeResult>;
  /** A person here can see and answer automation approvals (not on the headless server). */
  localAutomationApprovals?: boolean;
}

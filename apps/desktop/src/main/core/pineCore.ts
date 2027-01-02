import { applyNetworkProxy } from "../../agent/networkProxy";
import {
  DEFAULT_NETWORK_PROXY_SETTINGS,
  type PineNetworkProxySettings,
} from "../../shared/networkProxy";
import {
  CONNECTION_REPORTS_FILE,
  DEFAULT_CONNECTION_REPORTS_ENABLED,
} from "../../shared/connectionReports";
import { SIDE_CHAT_EVENT_CHANNEL } from "../../shared/sideChats";
import { sessionNoticeOf, type PineSessionNotice } from "../../shared/sessions";
import { realpath, rm } from "node:fs/promises";
import { hostname } from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  toErrorMessage,
  type AgentHostReply,
  type PineRuntimeEvent,
} from "../../agent/protocol";
import {
  readPineAgentSettings,
  writeWebServerSettings,
  type PineAgentSettings,
} from "../../agent/pineSettings";
import {
  SESSION_EVENT_CHANNEL,
  type PineAgentEvent,
  type PinePresentFileEvent,
  type PineSessionEvent,
  type PineSessionTeleportedEvent,
} from "../../shared/agent";
import { DEFAULT_APPROXIMATE_LOCATION_ENABLED } from "../../shared/approximateLocation";
import { listMcpServers } from "../mcpConfig";
import {
  PROVIDER_AUTH_EVENT_CHANNEL,
  isProviderAuthEvent,
} from "../../shared/models";
import {
  DEFAULT_ATTENTION_NOTIFICATIONS_ENABLED,
  DEFAULT_COMPLETION_SIGNAL_MODE,
  type PineCompletionSignalMode,
} from "../../shared/preferences";
import {
  FILE_PREVIEW_CHANGED_CHANNEL,
  PROJECT_FILES_CHANGED_CHANNEL,
} from "../../shared/projectFiles";
import {
  OPEN_PROJECT_CHANNEL,
  TEMPORARY_WORKSPACE_PROJECT_ID,
  PROJECT_ATTACHMENTS_DIRECTORY,
  PROJECTS_DIRECTORY,
  isTemporaryWorkspace,
  type PineLibraryChange,
} from "../../shared/projects";
import { WEB_CLIENT_ID, isVirtualClient } from "../../shared/webControl";
import { WECHAT_CLIENT_ID } from "../../shared/wechatRemote";
import { AgentProcessHost } from "../agentProcessHost";
import { AutomationService } from "../automation/service";
import { AutomationSecretStore } from "../automation/secrets";
import { AUTOMATION_SECRETS_FILE, AutomationStore } from "../automation/store";
import { PineSkillRepository } from "../../agent/skills/repository";
import { AUTOMATIONS_CHANGED_CHANNEL } from "../../shared/automation";
import { ApproximateLocationService } from "../approximateLocation";
import { FilePreviewWatcherRegistry } from "../filePreviewWatcher";
import { ModelMetadataService } from "../../agent/modelMetadata";
import { ExchangeRateService } from "../exchangeRates";
import { UsageReportService, type UsageSource } from "../usageReport";
import { USAGE_LEDGER_DIRECTORY } from "../../agent/usageLedger";
import { SIDE_CHATS_DIRECTORY } from "../sideChats";
import {
  displayCurrency,
  preferredCurrency,
  type DisplayCurrency,
} from "../../shared/currency";
import { PresentedFileRegistry } from "../presentedFiles";
import { ProjectFileWatcherRegistry } from "../projectFileWatcher";
import { ProjectRuntimeRegistry } from "../projectRuntime";
import { ProjectRepository } from "../projects/projectRepository";
import { PineRequestRouter, type PineRequestHandler } from "../requestRouter";
import { RuntimeDiagnostics } from "../runtimeDiagnostics";
import { WebCredentials } from "../webCredentials";
import { cloudServiceAddresses } from "../aldineAccountServices";
import { AccountFlags } from "../accountFlags";
import { AldineAccount, aldineAccountConfig } from "../aldineAccount";
import { OctavoContentService } from "../octavoContent";
import { RETIRED_OCTAVO_PROVIDER_ID } from "../../shared/octavo";
import { octavoPlanFacts } from "../../shared/octavoContent";
import {
  ACCOUNT_FLAGS_CHANGED_CHANNEL,
  accountFlagValues,
  type AccountFlagValues,
} from "../../shared/accountFlags";
import { ALDINE_ACCOUNT_CHANGED_CHANNEL } from "../../shared/aldineAccount";
import { createPineSync } from "../sync/pineSync";
import type { AccountSync } from "../sync/accountSync";
import { WebAccessStore } from "../webAccess";
import { WebApplication } from "../webApplication";
import { DeviceDirectory } from "@pine/rc-protocol";
import {
  SYNCED_SETTINGS_APPLIED_CHANNEL,
  type SyncResult,
} from "../../shared/accountSyncApi";
import {
  AGENT_DEFAULT_IDS,
  type AgentDefaults,
} from "../../shared/agentDefaults";
import { withAgentDefaults } from "../../agent/agentDefaults";
import { DEVICE_LINK_REQUESTS_CHANGED_CHANNEL } from "../../shared/deviceLinks";
import { AccountDevices } from "../remote/accountDevices";
import { DeviceLinks } from "../remote/deviceLinks";
import { PineCloud } from "../remote/pineCloud";
import { unlockCloud } from "../remote/cloudUnlock";
import { DeviceConversationsService } from "../remote/deviceConversations";
import { ConversationFeed } from "../conversationFeed";
import { RemoteHost } from "../remote/rcHost";
import { DEFAULT_PAGE_ORIGIN, RemoteControlStore } from "../remote/rcStore";
import { WebSessionState } from "../webSessionState";
import {
  SessionLiveOutputs,
  type SessionLiveOutput,
} from "./sessionLiveOutput";
import { WeChatBridge } from "../wechat/bridge";
import { WorkbenchStateRequests } from "../workbenchStateRequests";
import type { PineActivity, PineHost } from "./host";
import { LibraryChangeThrottle } from "./libraryChangeThrottle";
import {
  PROJECT_ID_PATTERN,
  PresentedFilePreviewRequestSchema,
  ProjectFilePreviewRequestSchema,
} from "./requestSchemas";
import { registerCoreRequests } from "./requests";
import { answerAutomationOperation } from "./requests/automations";
import { answerMcpOperation, listMcpCatalog } from "./requests/mcp";
import { agentHostProject, answerProjectOperation } from "./requests/projects";
import { movePin } from "./sessionPins";
import {
  deleteSessionCopy,
  notifyParentOf,
  notifyWatchersOf,
  moveSessionLinks,
  type MovedSession,
} from "./subSessions";
import { SubSessionUpdates } from "./subSessionUpdates";
import { AskingDevices, askingDevice } from "../sessionMove/askingDevices";
import { createCloudMovePorts } from "../sessionMove/cloudPorts";
import { createSessionMovePorts } from "../sessionMove/ports";
import { DeviceOpenings } from "../sessionMove/openings";
import { SessionMoves } from "../sessionMove/sessionMoves";
import { WorkGate } from "./workGate";
import { TurnAuthors, type TurnAuthorship } from "./turnAuthors";
import { AssistantService } from "./assistant";
import {
  answerSessionOperation,
  listConversations,
  sessionLibrary,
  startBackgroundSession,
} from "./requests/sessions";
import { listProjectSkills } from "./requests/skills";

/** What stopped a turn through `ui_session_stop`, rather than the user. */
type AgentStop = "parent" | "watcher" | "session";

/** How long stopping may take before the agent is ended by force. */
const STOP_TIMEOUT_MS = 5_000;
/** Its part for WeChat and automations, which finish through the agent. */
const REMOTE_STOP_TIMEOUT_MS = 2_000;

/**
 * Pine's application: projects, sessions, the agent process and the browser
 * interface, shared by the desktop app and the headless server. Requests from
 * any transport go through `router`; platform capabilities come from `host`.
 */
/** What a side chat may ask of its conversation's sessions: reading only. */
const SIDE_CHAT_SESSION_OPS: ReadonlySet<string> = new Set([
  "search",
  "tree",
  "relatives",
  "read",
]);

/** Applies the proxy to this process, and to Electron's requests. */
async function routeThroughProxy(
  host: PineHost,
  settings: PineNetworkProxySettings,
): Promise<void> {
  applyNetworkProxy(settings, host.resolveSystemProxy?.bind(host));
  await host.networkProxyChanged?.(settings);
}

/** Waits for the work to settle, however it ends, but not past the time. */
async function settledWithin(
  timeoutMs: number,
  work: Promise<unknown>[],
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.allSettled(work),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, timeoutMs);
    }),
  ]);
  clearTimeout(timer);
}

/**
 * Remote Control via Aldine is open to everyone for now.
 * PINE_REMOTE_NEEDS_ACCOUNT=1 makes it need an Aldine Account.
 */
const remoteNeedsAccount = () => process.env.PINE_REMOTE_NEEDS_ACCOUNT === "1";

export class PineCore {
  readonly router: PineRequestRouter;
  readonly agentDirectory: string;
  /** Root of the Pine-managed projects tree. */
  readonly projectsRoot: string;
  readonly repository: ProjectRepository;
  readonly runtimes: ProjectRuntimeRegistry;
  readonly agentHost: AgentProcessHost;
  readonly automations: AutomationService;
  readonly diagnostics: RuntimeDiagnostics;
  readonly web: WebApplication;
  /** Lets paired devices reach the local web server without port forwarding. */
  readonly remote: RemoteHost;
  /** Moves conversations between the account's devices. */
  readonly sessionMoves: SessionMoves;
  /** What windows of this Pine on other devices start with. */
  readonly openings: DeviceOpenings;
  /** The account's other devices; comes with `account`. */
  readonly deviceLinks: DeviceLinks | undefined;
  /** What is on them, for windows that show it beside their own. */
  readonly deviceConversations: DeviceConversationsService | undefined;
  private readonly accountDevices: AccountDevices | undefined;
  /** Lets the bound WeChat account send tasks to Pine. */
  readonly wechat: WeChatBridge;
  /** Pine's Assistant: its tools, dispatches and reports (main/core/assistant.ts). */
  readonly assistant: AssistantService;
  /** This Pine's conversations, for whoever lists them elsewhere. */
  readonly conversations: ConversationFeed;
  /** Only on the account's machine in the cloud. */
  private readonly askingDevices: AskingDevices | undefined;
  private readonly workGate: WorkGate | undefined;
  /** Undefined while Pine knows no account service; see `aldineAccountConfig`. */
  readonly account: AldineAccount | undefined;
  readonly accountFlags: AccountFlags | undefined;
  /** Undefined where no sync service is set up; see `createSyncParts`. */
  accountSync: AccountSync | undefined;
  /** Comes with `account`. */
  readonly octavoContent: OctavoContentService | undefined;
  readonly presentedFiles = new PresentedFileRegistry();
  readonly workbenchStateRequests = new WorkbenchStateRequests();
  readonly exchangeRates = new ExchangeRateService();
  readonly usage: UsageReportService;
  readonly modelMetadata: ModelMetadataService;
  readonly filePreviewWatchers: FilePreviewWatcherRegistry;
  /** Provider login id → the client that started it. */
  readonly providerLoginOwners = new Map<string, number>();
  completionSignalMode: PineCompletionSignalMode;
  attentionNotificationsEnabled: boolean;

  /**
   * Filesystem paths the user explicitly selected as message attachments, per
   * client. Previewing them mirrors the agent's read-only grant for the same
   * paths, so they may be served even outside granted folders.
   */
  private readonly attachedPreviewPaths = new Map<number, Set<string>>();
  private readonly webSessionState = new WebSessionState();
  private readonly liveOutputs = new SessionLiveOutputs();
  private readonly turnAuthors = new TurnAuthors();
  /** What users did in sub-sessions that the parents have yet to hear. */
  readonly subSessionUpdates = new SubSessionUpdates();
  private projectFileWatchers: ProjectFileWatcherRegistry | null = null;
  private approximateLocation: ApproximateLocationService | undefined;
  /**
   * Sessions that are mid-run or still own a running background task. Their
   * project's temporary files are in use, so they cannot be cleared.
   */
  private readonly runningSessions = new Set<string>();
  /** Sessions another session's `ui_session_stop` is stopping, and whether that is their parent. */
  private readonly agentStops = new Map<string, AgentStop>();
  /** Turns being aborted, and who asked for it. */
  private readonly abortsInFlight = new Map<string, "user" | AgentStop>();
  /** Work a session asked for that must wait until its reply ends. */
  private readonly afterReply = new Map<string, () => Promise<void>>();
  /** Long host requests being answered, to end when their tool is stopped. */
  private readonly hostRequestAborts = new Map<string, AbortController>();
  private readonly sessionsWithRunningTasks = new Set<string>();
  private stopping: Promise<void> | undefined;
  /** As the windows were last told. */
  private agentDefaults: AgentDefaults = {};
  /** Session list notices caused by a window's sessions, throttled per window. */
  private readonly sessionListChanges = new LibraryChangeThrottle<number>(
    (ownerId) => this.notifyLibraryChanged("sessions", ownerId),
  );

  static async create(host: PineHost): Promise<PineCore> {
    const agentDirectory = path.join(host.dataDirectory, "agent");
    const settings = await readPineAgentSettings(agentDirectory);
    const credentials = new WebCredentials(
      host.dataDirectory,
      host.credentialStorage,
    );
    await credentials.load();
    const webAccess = new WebAccessStore(
      path.join(agentDirectory, "web-access.json"),
    );
    await webAccess.load();
    const remoteStore = new RemoteControlStore(
      path.join(agentDirectory, "remote-control.json"),
    );
    await remoteStore.load();
    // Before the constructor, which already goes online. Pine still opens
    // when the proxy cannot be applied.
    const networkProxy = settings.networkProxy ?? {
      ...DEFAULT_NETWORK_PROXY_SETTINGS,
    };
    await routeThroughProxy(host, networkProxy).catch((error: unknown) =>
      console.error("The proxy could not be applied.", error),
    );
    const core = new PineCore(
      host,
      settings,
      credentials,
      webAccess,
      remoteStore,
    );
    if (host.resolveSystemProxy)
      core.agentHost.provideSystemProxy(host.resolveSystemProxy.bind(host));
    await core.agentHost.setNetworkProxy(networkProxy);
    if (core.account) {
      await core.accountFlags?.load();
      await core.applyConnectionReports(
        settings.connectionReportsEnabled ?? DEFAULT_CONNECTION_REPORTS_ENABLED,
      );
      await core.account.load();
      await core.followAccount(core.account.isSignedIn, true);
    } else if (host.octavoAccess)
      await core.agentHost.setOctavoAccount({
        octavoUrl: host.octavoAccess.octavoUrl,
        isRestored: true,
      });
    await core.askingDevices?.load();
    if (core.account || host.cloud)
      core.accountSync = await createPineSync(core, remoteStore);
    await core.agentHost.setAccountFlags(core.flags);
    core.sessionMoves.setConversationSync(core.flags.conversationSync);
    // Whatever sync meets, Pine opens without it.
    void core.accountSync
      ?.start()
      .catch((error: unknown) =>
        console.error("Account sync failed to start.", error),
      );
    // Before anything can continue a conversation that is not here.
    await core.sessionMoves.load();
    core.sessionMoves.start();
    // Remote Control is optional; a failure to start it must not stop Pine.
    void core.remote.start().catch(() => undefined);
    core.accountDevices?.start();
    await core.deviceLinks?.cloud?.start();
    // Last, so that everything an answer turns on or off is there.
    core.accountFlags?.start();
    // Likewise WeChat remote; it reports its own failures in its status.
    // A report the Orchestrator has yet to hear may be for WeChat.
    void core.wechat
      .start()
      .catch(() => undefined)
      .then(() => core.assistant.start())
      .catch((error: unknown) =>
        console.error("Failed to give the Orchestrator its reports.", error),
      );
    void core.automations
      .start()
      .catch((error: unknown) =>
        console.error("Automations failed to start.", error),
      );
    return core;
  }

  /** Sends Pine's own requests, and the agent's, the way the settings say. */
  async applyNetworkProxy(settings: PineNetworkProxySettings): Promise<void> {
    await routeThroughProxy(this.host, settings);
    await this.agentHost.setNetworkProxy(settings);
  }

  /** Off leaves nothing behind that was counted before. */
  async applyConnectionReports(enabled: boolean): Promise<void> {
    const file = path.join(this.agentDirectory, CONNECTION_REPORTS_FILE);
    await this.agentHost.setConnectionReports(enabled ? file : undefined);
    if (!enabled) await rm(file, { force: true });
  }

  /** Gives the agent Octavo's models and web search, or takes them away. */
  private async followAccount(
    signedIn: boolean,
    isRestored = false,
  ): Promise<void> {
    if (signedIn) await this.provideOctavoPlans();
    await this.agentHost.setOctavoAccount(
      signedIn && this.account
        ? {
            octavoUrl: this.account.octavoUrl,
            ...(isRestored ? { isRestored } : {}),
          }
        : undefined,
    );
  }

  /** The last known plans at once, and Octavo's answer when it comes. */
  private async provideOctavoPlans(): Promise<void> {
    const content = this.octavoContent;
    // Any language does: the agent gets only what is the same in all.
    const last = await content?.last("en-US");
    if (last) await this.agentHost.setOctavoPlans(octavoPlanFacts(last));
    void content?.latest("en-US");
  }

  private constructor(
    readonly host: PineHost,
    /** Settings as Pine started with them. */
    readonly settings: PineAgentSettings,
    readonly credentials: WebCredentials,
    webAccess: WebAccessStore,
    remoteStore: RemoteControlStore,
  ) {
    this.agentDirectory = path.join(host.dataDirectory, "agent");
    this.modelMetadata = new ModelMetadataService(this.agentDirectory);
    this.projectsRoot = path.join(host.dataDirectory, PROJECTS_DIRECTORY);
    this.completionSignalMode =
      settings.completionSignalMode ?? DEFAULT_COMPLETION_SIGNAL_MODE;
    this.attentionNotificationsEnabled =
      settings.attentionNotificationsEnabled ??
      DEFAULT_ATTENTION_NOTIFICATIONS_ENABLED;
    this.diagnostics = new RuntimeDiagnostics(
      host.logsDirectory,
      settings.diagnosticLoggingEnabled ?? false,
    );
    this.diagnostics.record("app:start", {
      version: host.version,
      ...host.runtime,
      platform: process.platform,
    });
    this.router = new PineRequestRouter((channel, clientId, run) =>
      this.diagnostics.trace(channel, clientId, run),
    );
    this.filePreviewWatchers = new FilePreviewWatcherRegistry(
      (senderId, target) =>
        target.source === "project"
          ? this.previewPath(senderId, target)
          : this.presentedFilePath(senderId, target),
      (senderId, watchId) => {
        this.sendClientEvent(senderId, FILE_PREVIEW_CHANGED_CHANNEL, {
          watchId,
        });
      },
    );
    this.agentHost = new AgentProcessHost(host.createAgentProcess);
    const accountConfig = aldineAccountConfig(process.env);
    if (accountConfig && host.openExternal) {
      const account = new AldineAccount({
        config: accountConfig,
        directory: host.dataDirectory,
        storage: host.credentialStorage,
        fetch: (url, init) => host.fetch(url, init),
        version: host.version,
        deviceIdentity: () => remoteStore.hostIdentity(),
        openExternal: host.openExternal.bind(host),
        onStatus: (status) => {
          host.aldineAccountChanged?.(status);
          this.web.server.publish(ALDINE_ACCOUNT_CHANGED_CHANNEL, status);
        },
        onSignedInChange: (signedIn) => {
          this.accountFlags?.accountChanged();
          this.accountFlagsChanged();
          return this.followAccount(signedIn);
        },
        onSigningOut: async () => {
          // An account that never had them has no list of devices to leave.
          if (this.accountFlags?.hadCloud) await this.accountDevices?.leave();
        },
        onUsage: (usage) =>
          void this.agentHost.setOctavoUsage(usage).catch(() => undefined),
      });
      this.account = account;
      this.accountFlags = new AccountFlags({
        issuer: accountConfig.issuer,
        fetch: (url, init) => host.fetch(url, init),
        accessToken: (rejected) =>
          account.accessTokenFor(accountConfig.issuer, rejected),
        userId: () => account.userId,
        filePath: path.join(host.dataDirectory, "account-flags.json"),
        onChange: () => this.accountFlagsChanged(),
      });
      this.octavoContent = new OctavoContentService({
        octavoUrl: accountConfig.octavoUrl,
        octavoResource: accountConfig.octavoResource,
        directory: host.dataDirectory,
        fetch: (url, init) => host.fetch(url, init),
        onContent: (content) =>
          void this.agentHost
            .setOctavoPlans(octavoPlanFacts(content))
            .catch(() => undefined),
      });
      this.agentHost.onOctavoNotice((notice) => account.setNotice(notice));
      this.agentHost.provideAccessTokens((rejected) =>
        account.accessToken(rejected),
      );
      this.agentHost.provideTrial(() => account.beginTrial());
    }
    if (!this.account && host.octavoAccess)
      this.agentHost.provideAccessTokens(host.octavoAccess.accessToken);
    this.repository = new ProjectRepository(this.projectsRoot);
    if (host.cloud) {
      this.askingDevices = new AskingDevices(
        path.join(this.agentDirectory, "asking-devices.json"),
      );
      this.workGate = new WorkGate(
        async (projectId) => await this.accountSync?.filesReady(projectId),
      );
    }
    this.usage = new UsageReportService({
      cacheFile: path.join(host.dataDirectory, "usage-cache.json"),
      sources: () => this.usageSources(),
    });
    const automationStore = new AutomationStore(this.projectsRoot);
    this.automations = new AutomationService({
      store: automationStore,
      secrets: new AutomationSecretStore(
        (projectId) =>
          path.join(
            automationStore.projectRoot(projectId),
            AUTOMATION_SECRETS_FILE,
          ),
        host.credentialStorage,
      ),
      projects: {
        list: () => this.repository.list(),
        dataPaths: (projectId) => this.repository.dataPaths(projectId),
      },
      agent: {
        createSession: async (location, projectId) => {
          await this.workGate?.pass(projectId);
          const result = await this.agentHost.createSession(location);
          return {
            sessionId: result.session.id,
            ...(result.sessionFile ? { sessionFile: result.sessionFile } : {}),
          };
        },
        selectModel: async (sessionId, selection) => {
          const catalog = await this.agentHost.getModelCatalog(
            this.agentDirectory,
          );
          // Pine no longer uses Octavo with a key. The run keeps the model a
          // new conversation gets instead of failing each time.
          if (
            selection.providerId === RETIRED_OCTAVO_PROVIDER_ID &&
            !catalog.models.some(
              ({ providerId }) => providerId === selection.providerId,
            )
          )
            return;
          const thinkingLevel =
            selection.thinkingLevel ??
            catalog.selection?.thinkingLevel ??
            "medium";
          await this.agentHost.selectModel(
            this.agentDirectory,
            selection.providerId,
            selection.modelId,
            thinkingLevel,
            sessionId,
            true,
          );
        },
        prompt: async (sessionId, message, locale) => {
          await this.agentHost.prompt(
            sessionId,
            message,
            undefined,
            [],
            "autonomous",
            locale,
          );
        },
        abort: async (sessionId) => {
          await this.agentHost.abort(sessionId);
        },
        dispose: async (sessionId) => {
          await this.agentHost.disposeSession(sessionId);
        },
      },
      agentDirectory: this.agentDirectory,
      webService: () => credentials.getService(),
      fetch: (url, init) => host.fetch(url, init),
      ...(host.automationPower ? { power: host.automationPower } : {}),
      notify: (notification) => host.notifyAutomation?.(notification),
      runFinished: (run) => {
        void this.assistant.relayAutomationRun(run).catch((error: unknown) => {
          console.error("Failed to tell the Orchestrator about a run.", error);
        });
      },
      changed: (event) => {
        host.automationsChanged?.(event);
        this.web.server.publish(AUTOMATIONS_CHANGED_CHANNEL, event);
        this.tellWeChat((wechat) => wechat.automationsChanged());
      },
      sessionsChanged: () => this.notifyLibraryChanged("sessions"),
      sessionReleased: (sessionId) => this.runtimes.forgetSession(sessionId),
      locale: () => host.locale?.() ?? "en-US",
      skills: (projectId) => {
        const dataPaths = this.repository.dataPaths(projectId);
        const repository = new PineSkillRepository({
          disabledGlobalSkillsPath:
            dataPaths.skillsSettingsPath ??
            path.join(dataPaths.projectRoot, "skills.json"),
          global: path.join(this.agentDirectory, "skills"),
          project:
            dataPaths.skillsRoot ?? path.join(dataPaths.projectRoot, "skills"),
        });
        return Promise.resolve(
          repository.listCombined().skills.map(({ skill }) => skill.name),
        );
      },
      // The servers Pine's MCP settings manage. The adapter itself is ESM
      // only and cannot load in the main process. Without a folder only the
      // global servers apply.
      mcpServers: async (folderPath) => [
        ...new Set(
          (await listMcpServers(folderPath ?? this.agentDirectory)).servers
            .filter(({ scope }) => folderPath || scope === "global")
            .map(({ name }) => name),
        ),
      ],
    });
    this.runtimes = new ProjectRuntimeRegistry(
      this.agentHost,
      this.agentDirectory,
      () => credentials.getService(),
    );
    this.runtimes.heldElsewhere = (sessionId) =>
      this.automations.isAutomationSession(sessionId);
    const { workGate, askingDevices } = this;
    this.runtimes.beforeWork = async (projectId, sessionId) => {
      // What steers a turn under way belongs to that turn.
      if (sessionId && this.sessionActivity(sessionId) !== "idle") return;
      await workGate?.pass(projectId);
      if (sessionId) await this.sessionMoves.beforeWork(projectId, sessionId);
    };
    this.conversations = new ConversationFeed({
      list: () => listConversations(this),
      isElsewhere: (sessionId) => this.sessionMoves.isElsewhere(sessionId),
    });
    this.web = new WebApplication({
      access: webAccess,
      router: this.router,
      runtimes: this.runtimes,
      state: this.webSessionState,
      conversations: this.conversations,
      sharesConversations: () => this.hasCloudFeatures,
      ...(askingDevices
        ? {
            askedBy: (headers) => {
              const device = askingDevice({
                id: headers["x-pine-device"],
                name: headers["x-pine-device-name"],
              });
              if (device) askingDevices.saw(device);
            },
          }
        : {}),
      ...(workGate
        ? { filesReady: (projectId) => workGate.pass(projectId) }
        : {}),
      isCloud: host.cloud !== undefined,
      rendererRoot: host.renderer.root,
      devUrl: host.renderer.devUrl,
      previewPath: (ownerId, request) => this.previewPath(ownerId, request),
      presentedPath: async (ownerId, request) => {
        const { path: filePath } =
          PresentedFilePreviewRequestSchema.parse(request);
        const snapshots = this.webSessionState.snapshots(
          (id) => this.runtimes.projectOfLiveSession(id)?.id,
        );
        if (
          snapshots.some((snapshot) =>
            snapshot.events.some(
              (event) =>
                event.type === "present-file" &&
                event.target.source === "presented" &&
                event.target.path === filePath,
            ),
          )
        )
          this.presentedFiles.remember(ownerId, filePath);
        return this.presentedFilePath(ownerId, request);
      },
      allowAttachment: (filePath) => this.allowAttachment(filePath),
      rememberAttachments: (ownerId, paths) =>
        this.rememberAttachments(ownerId, paths),
      persistSettings: (webServer) =>
        writeWebServerSettings(this.agentDirectory, webServer),
      releaseSubscriptions: () => {
        this.projectFileWatchers?.disposeSender(WEB_CLIENT_ID);
        this.filePreviewWatchers.disposeSender(WEB_CLIENT_ID);
        this.attachedPreviewPaths.delete(WEB_CLIENT_ID);
        this.presentedFiles.forget(WEB_CLIENT_ID);
      },
      respondWorkbench: (request) => {
        this.workbenchStateRequests.respond(WEB_CLIENT_ID, request);
      },
    });
    const { account, accountFlags } = this;
    // An account that lost the cloud features is refused, which Pine then
    // hears of before it next asks by itself.
    const cloudFetch = (url: string, init?: RequestInit) => {
      const fetch = (address: string, options?: RequestInit) =>
        host.fetch(address, options);
      return (accountFlags?.watching(fetch) ?? fetch)(url, init);
    };
    const hostName = hostname().replace(/\.local$/, "");
    this.accountDevices =
      account &&
      new AccountDevices({
        store: remoteStore,
        directory: new DeviceDirectory({
          origin: account.issuer,
          fetch: cloudFetch,
          accessToken: (rejected) =>
            account.accessTokenFor(account.issuer, rejected),
        }),
        userId: () => account.userId,
        isOn: () => this.hasCloudFeatures,
        name: hostName,
        kind: host.deviceKind ?? "desktop",
        onRemoved: () =>
          void this.remote
            .takenOut()
            .catch(() => undefined)
            .then(() => this.deviceLinks?.accountChanged()),
        onRenewed: () =>
          void this.remote
            .membershipEnded()
            .catch(() => undefined)
            .then(() => this.deviceLinks?.accountChanged()),
      });
    this.remote = new RemoteHost({
      store: remoteStore,
      fetch: (url, init) => host.fetch(url, init),
      web: () => this.web.server.loopbackAccess(),
      pageOrigin: process.env.PINE_RC_PAGE_ORIGIN || DEFAULT_PAGE_ORIGIN,
      hostName,
      ...(this.accountDevices ? { account: this.accountDevices } : {}),
      asksNothing: () => this.runtimes.hasLiveSessionIn("YOLO"),
      onRequests: () => {
        const requests = this.remote.requests.list();
        host.deviceLinkRequestsChanged?.(requests);
        this.web.server.publish(DEVICE_LINK_REQUESTS_CHANGED_CHANNEL, requests);
      },
      ...(account && remoteNeedsAccount()
        ? { signedIn: () => account.isSignedIn }
        : {}),
      version: host.version,
      releasedVersion: host.releasedVersion?.bind(host),
      approve: (request) =>
        host.approveRemotePairing?.(request) ?? Promise.resolve(false),
      onChange: () => host.remoteControlChanged?.(this.remote.status()),
    });
    const { cloudUrl } = cloudServiceAddresses(process.env);
    const { accountDevices } = this;
    const cloud =
      account && accountDevices && cloudUrl
        ? new PineCloud({
            url: cloudUrl,
            userId: () => accountDevices.userId,
            accessTokenFor: (resource, rejected) =>
              account.accessTokenFor(resource, rejected),
            fetch: cloudFetch,
            device: async () => ({
              id: await accountDevices.ownId(),
              name: hostName,
            }),
            filePath: path.join(this.agentDirectory, "pine-cloud.json"),
          })
        : undefined;
    this.deviceLinks =
      this.accountDevices &&
      new DeviceLinks({
        store: remoteStore,
        account: this.accountDevices,
        host: this.remote,
        fetch: (url, init) => host.fetch(url, init),
        ...(cloud ? { cloud } : {}),
      });
    this.deviceConversations =
      this.accountDevices &&
      this.deviceLinks &&
      new DeviceConversationsService({
        links: this.deviceLinks,
        userId: () => this.accountDevices?.userId,
        filePath: path.join(this.agentDirectory, "device-conversations.json"),
        scope: host.dataDirectory,
      });
    // WeChat calls the core directly, as its own client, never the router.
    this.runtimes.isWeChatSession = (sessionId) =>
      this.wechat.originOf(sessionId) !== undefined;
    this.assistant = new AssistantService(this);
    this.wechat = new WeChatBridge({
      core: {
        runtimes: this.runtimes,
        repository: this.repository,
        automations: this.automations,
        notifyLibraryChanged: (change, sourceClientId) =>
          this.notifyLibraryChanged(change, sourceClientId),
        rememberAttachments: (clientId, paths) =>
          this.rememberAttachments(clientId, paths),
        startBackgroundSession: (input) => startBackgroundSession(this, input),
        sessionLibrary: () => sessionLibrary(this),
        listSkills: (projectId) => listProjectSkills(this, projectId),
        listMcpServers: (projectId) =>
          listMcpCatalog(this, WECHAT_CLIENT_ID, projectId),
        assistant: {
          send: ({ message, locale, ceiling, steer, attachments }) =>
            this.assistant.send(message, {
              locale,
              source: "wechat",
              ceiling,
              steer,
              ...(attachments ? { attachments } : {}),
            }),
          sessionId: () => this.assistant.thread(),
        },
      },
      host: {
        version: host.version,
        computerName: hostname().replace(/\.local$/, ""),
        locale: () => host.locale?.() ?? "en-US",
        currency: () => this.displayCurrency(),
        fetch: (url, init) => host.fetch(url, init),
        credentialStorage: host.credentialStorage,
        dataDirectory: host.dataDirectory,
        agentDirectory: this.agentDirectory,
        localAutomationApprovals: host.localAutomationApprovals ?? false,
        changed: (status) => host.wechatChanged?.(status),
        notify: (notification) => host.notifyWeChat?.(notification),
        ...(host.transcribeVoice
          ? { transcribeVoice: host.transcribeVoice }
          : {}),
      },
    });
    // A result of work asked for in WeChat goes there while WeChat can take it.
    this.assistant.onWakeForWeChat = (thread, reported) =>
      this.wechat.expectAssistantReply(thread, reported);
    this.assistant.notify = (notification) =>
      host.notifyAssistant?.(notification);
    this.assistant.locale = () => host.locale?.() ?? "en-US";
    // Sessions the Assistant dispatches in a WeChat turn send their approval
    // cards to WeChat, like any session a WeChat session starts; their
    // results come back through the Orchestrator.
    this.assistant.onDispatched = (dispatch) =>
      this.tellWeChat((wechat) =>
        wechat.sessionSpawned(
          dispatch.parentSessionId,
          dispatch.sessionId,
          dispatch.projectId,
        ),
      );
    this.sessionMoves = this.createSessionMoves();
    this.runtimes.moves = this.sessionMoves;
    this.openings = new DeviceOpenings({
      directory: path.join(host.dataDirectory, "incoming-drafts"),
      attachmentsRoot: (projectId) =>
        this.repository.dataPaths(projectId ?? TEMPORARY_WORKSPACE_PROJECT_ID)
          .attachmentsRoot,
      projectOf: (workspaceId) => this.sessionMoves.useWorkspace(workspaceId),
      isArriving: (projectId) =>
        this.accountSync
          ?.status()
          .projects.some(
            (project) =>
              project.projectId === projectId && project.isDownloading,
          ) ?? false,
      workspace: async (projectId) =>
        this.sessionMoves.ports?.workspace(projectId),
    });
    registerCoreRequests(this);
    this.agentHost.subscribe((event) => this.routeAgentEvent(event));
    // Ready before the first message, so no turn waits on the lookup.
    if (
      settings.approximateLocationEnabled ??
      DEFAULT_APPROXIMATE_LOCATION_ENABLED
    )
      void this.location().current();
  }

  private createSessionMoves(): SessionMoves {
    const { host, repository, runtimes, accountDevices } = this;
    return new SessionMoves(
      {
        device: {
          name: host.cloud?.name ?? hostname().replace(/\.local$/, ""),
          platform: process.platform,
        },
        projects: () => repository.list(),
        project: (projectId) => repository.get(projectId),
        dataPaths: (projectId) => repository.dataPaths(projectId),
        isBusy: (sessionId) =>
          this.sessionActivity(sessionId) !== "idle" ||
          this.automations.isAutomationSession(sessionId) ||
          host.listeningSession?.() === sessionId,
        hasRunningTasks: (sessionId) =>
          this.sessionsWithRunningTasks.has(sessionId),
        isAssistant: (projectId, sessionId) =>
          this.assistant.isConversation(sessionId, projectId),
        release: async (_projectId, sessionId) => {
          await runtimes.releaseSession(sessionId);
          this.sessionsWithRunningTasks.delete(sessionId);
        },
        link: async (projectId, parent, children) => {
          await repository.updateSessionParents(projectId, (parents) => ({
            ...parents,
            ...Object.fromEntries(children.map((child) => [child, parent])),
          }));
          this.notifyLibraryChanged("projects");
        },
        deleteCopy: async (projectId, sessionId) => {
          await deleteSessionCopy(
            this,
            await repository.get(projectId),
            sessionId,
          );
          this.notifyLibraryChanged("sessions");
        },
        sessionsChanged: () => this.notifyLibraryChanged("sessions"),
        isOn: () => this.hasCloudFeatures,
        changed: (change) => {
          host.sessionMovesChanged?.(change);
          this.web.sessionMovesChanged(change);
        },
      },
      host.cloud && this.askingDevices
        ? createCloudMovePorts({
            device: { id: host.cloud.deviceId, name: host.cloud.name },
            asking: this.askingDevices,
            sync: () => this.accountSync,
            project: (projectId) => repository.get(projectId),
            directory: path.join(host.dataDirectory, "session-arrivals"),
          })
        : this.deviceLinks &&
            accountDevices &&
            createSessionMovePorts({
              links: this.deviceLinks,
              ownId: () => accountDevices.ownId(),
              sync: () => this.accountSync,
              project: (projectId) => repository.get(projectId),
            }),
    );
  }

  /** What Aldine Account switched on for the account. */
  get flags(): AccountFlagValues {
    // Pine Cloud runs only for an account that has it, and asks nobody. The
    // sync service says by itself when it may not sync the settings.
    if (this.host.cloud)
      return { ...accountFlagValues(), settingsSync: true, cloud: true };
    return this.accountFlags?.values ?? accountFlagValues();
  }

  /** Aldine Account has said what it switched, now or at an earlier start. */
  get areFlagsKnown(): boolean {
    return !this.host.cloud && this.accountFlags?.isKnown === true;
  }

  get hasCloudFeatures(): boolean {
    return this.flags.cloud;
  }

  /** Someone signed in or out, or something was switched for the account. */
  private accountFlagsChanged(): void {
    const { flags } = this;
    const { agentDefaults } = flags;
    const hasNewDefaults = !isDeepStrictEqual(
      agentDefaults,
      this.agentDefaults,
    );
    this.agentDefaults = agentDefaults;
    this.remote.accountChanged();
    this.deviceLinks?.accountChanged();
    void this.accountSync?.accountChanged();
    this.sessionMoves.setConversationSync(flags.conversationSync);
    this.sessionMoves.featuresChanged();
    void this.agentHost.setAccountFlags(flags).catch(() => undefined);
    this.host.accountFlagsChanged?.(flags);
    this.web.server.publish(ACCOUNT_FLAGS_CHANGED_CHANNEL, flags);
    if (hasNewDefaults) this.agentSettingsChanged(AGENT_DEFAULT_IDS);
  }

  /** Has every window read these settings again, as after a sync. */
  agentSettingsChanged(ids: readonly string[]): void {
    this.host.syncedSettingsApplied?.([...ids]);
    this.web.server.publish(SYNCED_SETTINGS_APPLIED_CHANNEL, [...ids]);
  }

  /** The agent's settings in effect, with the defaults of the account. */
  async agentSettings(): Promise<PineAgentSettings> {
    return withAgentDefaults(
      await readPineAgentSettings(this.agentDirectory),
      this.flags.agentDefaults,
    );
  }

  /** Lets Pine Cloud open what the account's private key seals. */
  async unlockCloud(): Promise<SyncResult> {
    const { accountSync, deviceLinks, sessionMoves } = this;
    if (!accountSync || !deviceLinks?.cloud || !sessionMoves.ports)
      return { ok: false, problem: "failed" };
    const { ports } = sessionMoves;
    return unlockCloud({
      cloud: deviceLinks.cloud,
      invoke: (deviceId, channel, request) =>
        ports.invoke(deviceId, channel, request),
      sync: accountSync,
    });
  }

  handle(channel: string, handler: PineRequestHandler): void {
    this.router.register(channel, handler);
  }

  /**
   * The currency costs are shown in outside the renderer (WeChat replies):
   * the preference set in Pine, at the latest cached rate, or USD while
   * there is none yet, like the renderer's currency store.
   */
  displayCurrency(): DisplayCurrency {
    const wanted = preferredCurrency(
      this.host.currencyPreference?.(),
      this.host.systemRegion,
      [Intl.DateTimeFormat().resolvedOptions().locale],
    );
    // Fetches or refreshes the rates for the next reply; cheap while cached.
    if (wanted !== "USD") void this.exchangeRates.get().catch(() => {});
    return displayCurrency(wanted, this.exchangeRates.latest());
  }

  /** Where model usage is kept: conversations, and the work beside them. */
  private async usageSources(): Promise<UsageSource[]> {
    const projects = await this.repository.list();
    return [
      ...projects.flatMap(({ id }): UsageSource[] => {
        const { projectRoot, sessionsRoot } = this.repository.dataPaths(id);
        return [
          { directory: sessionsRoot, kind: "chat", projectId: id },
          {
            directory: path.join(projectRoot, SIDE_CHATS_DIRECTORY),
            kind: "sideChat",
            projectId: id,
          },
        ];
      }),
      {
        directory: path.join(this.agentDirectory, USAGE_LEDGER_DIRECTORY),
        kind: "other",
        projectId: null,
      },
    ];
  }

  location(): ApproximateLocationService {
    this.approximateLocation ??= new ApproximateLocationService({
      databasePath: this.host.geoipDatabasePath,
      cachePath: path.join(
        this.host.dataDirectory,
        "approximate-location.json",
      ),
      fetch: (url, init) => this.host.fetch(url, init),
    });
    return this.approximateLocation;
  }

  /** Where a project's tools run, such as its MCP servers. */
  async defaultFolderPath(projectId: string): Promise<string> {
    const project = await this.repository.get(projectId);
    const folder = project.folders.find(
      (entry) => entry.id === project.defaultFolderId,
    );
    if (!folder?.isAvailable)
      throw new Error("The project's default folder is unavailable.");
    return folder.path;
  }

  sendClientEvent(clientId: number, channel: string, value: unknown): void {
    if (clientId === WEB_CLIENT_ID) this.web.server.publish(channel, value);
    // WeChat and any other windowless client hear events through their hooks.
    else if (isVirtualClient(clientId)) return;
    else this.host.sendToClient(clientId, channel, value);
  }

  sendSessionEvent(
    ownerId: number,
    event: PineSessionEvent,
    recipients?: number[],
  ): void {
    const attached =
      recipients ??
      (event.type === "session-reset"
        ? this.runtimes.clientsOfProject(event.projectId)
        : this.runtimes.clientsOfSession(event.sessionId));
    const clients = attached.length ? attached : [ownerId];
    for (const clientId of clients) {
      if (event.type === "present-file" && event.target.source === "presented")
        this.presentedFiles.remember(clientId, event.target.path);
      if (clientId !== WEB_CLIENT_ID)
        this.sendClientEvent(
          clientId,
          SESSION_EVENT_CHANNEL,
          event.type === "present-file" &&
            clientId !== ownerId &&
            !isVirtualClient(ownerId)
            ? { ...event, otherWindow: true }
            : event,
        );
    }
    this.web.publishSession(event);
  }

  /**
   * Tells the other interfaces their session and project lists are stale, so
   * a change made in one shows in every one.
   */
  notifyLibraryChanged(
    change: PineLibraryChange,
    sourceClientId?: number,
  ): void {
    this.host.libraryChanged(change, sourceClientId);
    this.web.libraryChanged(change);
    if (change === "sessions") this.sessionMoves.sessionsChanged();
    if (change === "projects") {
      void this.automations.projectsChanged();
      void this.accountSync?.projectsChanged();
    }
  }

  /** Closes the tabs of deleted sessions in every interface. */
  notifySessionsDeleted(sessionIds: string[]): void {
    if (!sessionIds.length) return;
    // Deleting the Assistant's conversation, like any session, ends it.
    this.assistant.sessionsDeleted(sessionIds);
    this.host.sessionsDeleted?.(sessionIds);
    this.web.sessionsDeleted(sessionIds);
  }

  rememberAttachments(
    clientId: number,
    attachmentPaths: readonly string[],
  ): void {
    const registered = this.attachedPreviewPaths.get(clientId) ?? new Set();
    for (const attachmentPath of attachmentPaths)
      registered.add(path.resolve(attachmentPath));
    this.attachedPreviewPaths.set(clientId, registered);
  }

  /**
   * Whether a file may be served as an attachment: either a Pine-managed
   * pasted attachment (`<projectsRoot>/<projectId>/attachments/<file>`) or a
   * file inside a folder granted to one of the currently open projects.
   */
  isServableAttachmentPath(resolvedPath: string): boolean {
    const relativePath = path.relative(this.projectsRoot, resolvedPath);
    if (
      relativePath !== "" &&
      !relativePath.startsWith(`..${path.sep}`) &&
      relativePath !== ".." &&
      !path.isAbsolute(relativePath)
    ) {
      const segments = relativePath.split(path.sep);
      if (
        segments.length === 3 &&
        segments[1] === PROJECT_ATTACHMENTS_DIRECTORY &&
        PROJECT_ID_PATTERN.test(segments[0])
      ) {
        return true;
      }
    }
    if (this.runtimes.isInsideGrantedFolder(resolvedPath)) return true;
    for (const registered of this.attachedPreviewPaths.values()) {
      if (registered.has(resolvedPath)) return true;
    }
    return false;
  }

  /**
   * Whether the desktop attachment protocol may serve a path. Adds the open
   * projects' temporary folders, where the agent writes scratch images.
   */
  async isServableAttachmentRequest(resolvedPath: string): Promise<boolean> {
    return (
      this.isServableAttachmentPath(resolvedPath) ||
      (await this.runtimes.isInsideTemporaryFolder(resolvedPath))
    );
  }

  private async allowAttachment(filePath: string): Promise<boolean> {
    if (this.isServableAttachmentPath(filePath)) return true;
    if (await this.runtimes.isInsideCanonicalGrantedFolder(filePath))
      return true;
    if (await this.runtimes.isInsideTemporaryFolder(filePath)) return true;
    for (const paths of this.attachedPreviewPaths.values())
      for (const registered of paths)
        if ((await realpath(registered).catch(() => null)) === filePath)
          return true;
    return false;
  }

  async previewPath(ownerId: number, request: unknown): Promise<string> {
    const entry = ProjectFilePreviewRequestSchema.parse(request);
    if (!this.runtimes.isOpen(ownerId, entry.projectId))
      throw new Error("Project is no longer open.");
    const [filePath] = await this.runtimes.projectEntryPaths(ownerId, [entry]);
    if (!this.runtimes.isOpen(ownerId, entry.projectId))
      throw new Error("Project is no longer open.");
    return filePath;
  }

  /**
   * Resolve a presented file for content serving. The path must still be an
   * absolute path this client presented, so a tab can never turn the media
   * protocol into a generic disk read.
   */
  async presentedFilePath(ownerId: number, request: unknown): Promise<string> {
    const { path: requestedPath } =
      PresentedFilePreviewRequestSchema.parse(request);
    const canonicalPath = await realpath(requestedPath).catch(() => null);
    if (!canonicalPath || !this.presentedFiles.allows(ownerId, canonicalPath)) {
      throw new Error("This file was not presented to this window.");
    }
    return canonicalPath;
  }

  projectFileWatchersFor(): ProjectFileWatcherRegistry {
    this.projectFileWatchers ??= new ProjectFileWatcherRegistry(
      (senderId, projectId, folderId, relativePath) =>
        this.runtimes.resolveDirectory(
          senderId,
          projectId,
          folderId,
          relativePath,
        ),
      (senderId, changes) => {
        this.sendClientEvent(senderId, PROJECT_FILES_CHANGED_CHANNEL, {
          folders: changes,
        });
      },
    );
    return this.projectFileWatchers;
  }

  /** Forgets everything a desktop window held once it goes away. */
  releaseClient(clientId: number): void {
    this.attachedPreviewPaths.delete(clientId);
    this.presentedFiles.forget(clientId);
    this.projectFileWatchers?.disposeSender(clientId);
    this.filePreviewWatchers.disposeSender(clientId);
    void this.runtimes.dispose(clientId);
  }

  /** How sync stands, for whoever decides when the machine may sleep. */
  syncActivity(): { isLocked: boolean; isBusy: boolean } | undefined {
    const { accountSync, workGate } = this;
    if (!this.host.cloud || !accountSync) return undefined;
    return {
      isLocked: accountSync.status().isLocked,
      isBusy:
        accountSync.isBusy ||
        this.sessionMoves.isBusy ||
        (workGate?.waiting ?? 0) > 0,
    };
  }

  /** Starts nothing new and brings the cloud up to date, before a stop. */
  async settle(): Promise<void> {
    this.workGate?.hold();
    await this.accountSync?.settle();
    await this.sessionMoves.settleAll();
  }

  /** What is under way, for whoever decides when this Pine may stop. */
  activity(): PineActivity {
    const sessions = (ids: Iterable<string>) =>
      [...ids].flatMap((sessionId) => {
        const projectId = this.runtimes.projectOfLiveSession(sessionId)?.id;
        return projectId ? [{ sessionId, projectId }] : [];
      });
    const running = sessions(this.runningSessions);
    const automations = this.automations.activity();
    return {
      running,
      waiting: running.filter(({ sessionId }) =>
        this.runtimes.hasPendingApproval(sessionId),
      ).length,
      tasks: this.sessionsWithRunningTasks.size,
      automations: automations.running,
      ...(automations.nextRunAt ? { nextRunAt: automations.nextRunAt } : {}),
    };
  }

  /** Takes up a turn that ended with Pine's process, as a browser would. */
  async continueCutOff(projectId: string, sessionId: string): Promise<void> {
    if (await this.assistant.isConversation(sessionId, projectId)) return;
    if (!this.runtimes.isOpen(WEB_CLIENT_ID, projectId))
      await this.router.invoke(
        OPEN_PROJECT_CHANNEL,
        { clientId: WEB_CLIENT_ID, source: "web" },
        { id: projectId },
      );
    await this.runtimes.retry(
      WEB_CLIENT_ID,
      { projectId, sessionId },
      { focus: false },
    );
  }

  /** Sessions still running or holding a running background task. */
  runningWorkCount(): number {
    return new Set([...this.runningSessions, ...this.sessionsWithRunningTasks])
      .size;
  }

  /**
   * Whether closing this window would cut off work of its sessions, of which
   * `listening` is the one Live Context captures into, if any. Work another
   * window holds too carries on there.
   */
  clientHasWork(clientId: number, listening?: string): boolean {
    return [
      ...this.runningSessions,
      ...this.sessionsWithRunningTasks,
      ...(listening ? [listening] : []),
    ].some((sessionId) => {
      const windows = this.runtimes
        .clientsOfSession(sessionId)
        .filter((id) => !isVirtualClient(id));
      return windows.length === 1 && windows[0] === clientId;
    });
  }

  /**
   * Runs another session's `ui_session_stop` of `sessionId`. Any abort that
   * does not come through here counts as the user's. `watcher` is the
   * Orchestrator stopping a session it did not dispatch.
   */
  async stopForSession<T>(
    sessionId: string,
    by: AgentStop,
    stop: () => Promise<T>,
  ): Promise<T> {
    this.agentStops.set(sessionId, by);
    try {
      return await stop();
    } finally {
      this.agentStops.delete(sessionId);
    }
  }

  /** A sub-session's parent hears what comes of each turn (see notifyParentOf). */
  private reportToParent(
    sessionId: string,
    state: PineSessionNotice["state"],
    turn: TurnAuthorship,
    moved?: MovedSession,
  ): void {
    void notifyParentOf(
      this,
      sessionId,
      state,
      turn,
      ...(moved ? [moved] : []),
    ).catch((error: unknown) =>
      console.error("Failed to tell a session about its sub-session.", error),
    );
  }

  /** The Orchestrator hears of the sessions it watches (see notifyWatchersOf). */
  private reportToWatchers(
    sessionId: string,
    state: PineSessionNotice["state"],
    turn: TurnAuthorship,
    moved?: MovedSession,
  ): void {
    void notifyWatchersOf(
      this,
      sessionId,
      state,
      turn,
      ...(moved ? [moved] : []),
    ).catch((error: unknown) =>
      console.error(
        "Failed to tell the Orchestrator about a session it watches.",
        error,
      ),
    );
  }

  /** What a session is doing now, as its relatives see it. */
  sessionActivity(sessionId: string): "running" | "awaiting-approval" | "idle" {
    if (this.runtimes.hasPendingApproval(sessionId)) return "awaiting-approval";
    return this.runningSessions.has(sessionId) ? "running" : "idle";
  }

  /** What a running session is in the middle of; undefined unless it runs. */
  sessionLiveOutput(sessionId: string): SessionLiveOutput | undefined {
    return this.sessionActivity(sessionId) === "running"
      ? this.liveOutputs.get(sessionId)
      : undefined;
  }

  /** Whether a session of the project, other than `except`, is working. */
  projectHasRunningWork(projectId: string, except?: string): boolean {
    return this.runtimes
      .liveSessionIdsOf(projectId)
      .some(
        (sessionId) =>
          sessionId !== except &&
          (this.runningSessions.has(sessionId) ||
            this.sessionsWithRunningTasks.has(sessionId)),
      );
  }

  /**
   * Runs `update` once the session's reply ends, after those already waiting.
   * An update of a session's own project restarts that project's sessions, so
   * it cannot run mid-turn.
   */
  scheduleAfterReply(sessionId: string, update: () => Promise<void>): void {
    const earlier = this.afterReply.get(sessionId);
    this.afterReply.set(
      sessionId,
      earlier
        ? async () => {
            // One change that fails does not keep the next from applying.
            await earlier().catch((error: unknown) =>
              console.error("Failed to apply a change asked for.", error),
            );
            await update();
          }
        : update,
    );
  }

  /**
   * Stop the agent process and its tools, and close browser access. Nothing
   * here may keep Pine from quitting: an agent that no longer answers also
   * holds up whatever waits for it, so every wait has an end.
   */
  stop(): Promise<void> {
    this.stopping ??= this.stopAll();
    return this.stopping;
  }

  private async stopAll(): Promise<void> {
    const deadline = Date.now() + STOP_TIMEOUT_MS;
    this.workGate?.stop();
    this.sessionListChanges.dispose();
    this.accountFlags?.stop();
    this.accountDevices?.stop();
    this.deviceConversations?.close();
    this.deviceLinks?.closeAll();
    this.remote.stop();
    this.sessionMoves.stop();
    await settledWithin(REMOTE_STOP_TIMEOUT_MS, [
      this.wechat.stop(),
      this.automations.stop(),
    ]);
    const remaining = deadline - Date.now();
    await Promise.all([
      this.agentHost.dispose(remaining),
      settledWithin(remaining, [
        this.stopWeb(),
        this.account?.settled() ?? Promise.resolve(),
        this.accountSync?.stop() ?? Promise.resolve(),
      ]),
    ]);
  }

  /** Releases watchers and processes as Pine exits, without waiting. */
  dispose(): void {
    this.sessionListChanges.dispose();
    this.accountFlags?.stop();
    this.accountDevices?.stop();
    this.deviceConversations?.close();
    this.deviceLinks?.closeAll();
    this.remote.dispose();
    this.tellWeChat((wechat) => wechat.dispose());
    void this.automations.stop();
    void this.accountSync?.stop();
    void this.stopWeb();
    this.projectFileWatchers?.dispose();
    this.filePreviewWatchers.dispose();
    void this.agentHost.dispose();
  }

  private stopWeb() {
    return this.web.configure({ ...this.web.server.status(), enabled: false });
  }

  /**
   * Reports something to WeChat remote from an event path. The bridge is
   * optional: its failure must never break routing or the caller.
   */
  private tellWeChat(report: (wechat: WeChatBridge) => void): void {
    try {
      report(this.wechat);
    } catch (error) {
      console.error("WeChat remote failed to observe Pine.", error);
    }
  }

  private trackSessionWork(agentEvent: PineAgentEvent): void {
    this.liveOutputs.observe(agentEvent);
    this.turnAuthors.observe(agentEvent);
    if (agentEvent.type === "run-state") {
      const { sessionId, state } = agentEvent;
      const isWorking = state === "running" || state === "aborting";
      const wasWorking = this.runningSessions.has(sessionId);
      if (isWorking) this.runningSessions.add(sessionId);
      else this.runningSessions.delete(sessionId);
      const projectId = this.runtimes.projectOfLiveSession(sessionId)?.id;
      if (projectId && isWorking && !wasWorking)
        void this.sessionMoves.workStarted(projectId, sessionId);
      else if (projectId && !isWorking)
        this.sessionMoves.workStopped(projectId);
    } else if (agentEvent.type === "background-tasks") {
      if (agentEvent.tasks.some((task) => task.status === "running"))
        this.sessionsWithRunningTasks.add(agentEvent.sessionId);
      else this.sessionsWithRunningTasks.delete(agentEvent.sessionId);
    }
  }

  private routeAgentEvent(agentEvent: PineRuntimeEvent): void {
    if (isProviderAuthEvent(agentEvent)) {
      const ownerId = this.providerLoginOwners.get(agentEvent.loginId);
      if (ownerId !== undefined)
        this.sendClientEvent(ownerId, PROVIDER_AUTH_EVENT_CHANNEL, agentEvent);
      return;
    }
    if (agentEvent.type === "host-request-cancelled") {
      this.hostRequestAborts.get(agentEvent.requestId)?.abort();
      return;
    }
    // Asked before every model request, so it is answered even when no window
    // holds the session, and for side chats and automation runs alike.
    if (
      agentEvent.type === "host-request" &&
      agentEvent.request.kind === "attached-projects"
    ) {
      void this.answerAttachedProjects(
        agentEvent.sessionId,
        agentEvent.requestId,
        agentEvent.request.projectIds,
      );
      return;
    }
    // Automation runs belong to no window; only the service sees them.
    if (this.automations.observeAgentEvent(agentEvent)) {
      if (agentEvent.type === "host-request")
        void this.answerAutomationRequest(agentEvent, true);
      return;
    }
    const sideChat = this.runtimes.sideChatOf(agentEvent.sessionId);
    if (sideChat) {
      this.routeSideChatEvent(agentEvent, sideChat);
      return;
    }
    const ownerId = this.runtimes.controllerOfSession(agentEvent.sessionId);
    if (ownerId === undefined) {
      this.host.observeAgentEvent?.(agentEvent, undefined);
      this.tellWeChat((wechat) =>
        wechat.observeAgentEvent(agentEvent, undefined),
      );
      return;
    }
    this.trackSessionWork(agentEvent);
    this.host.observeAgentEvent?.(agentEvent, ownerId);
    this.tellWeChat((wechat) => wechat.observeAgentEvent(agentEvent, ownerId));
    if (agentEvent.type === "present-file") {
      void this.forwardPresentedFile(agentEvent, ownerId);
      return;
    }
    if (agentEvent.type === "host-request") {
      void this.answerHostRequest(agentEvent, ownerId);
      return;
    }
    if (agentEvent.type === "context-usage") {
      this.runtimes.updateContextUsage(agentEvent.sessionId, {
        tokens: agentEvent.tokens,
        contextWindow: agentEvent.contextWindow,
        percent: agentEvent.percent,
        cost: agentEvent.cost,
        cacheHitRate: agentEvent.cacheHitRate,
        responseSpeed: agentEvent.responseSpeed,
        promptCache: agentEvent.promptCache,
      });
    } else if (agentEvent.type === "message-end") {
      const reportId = sessionNoticeOf(agentEvent.message)?.reportId;
      if (reportId) this.assistant.reportTaken(reportId);
    } else if (agentEvent.type === "session-updated") {
      this.runtimes.updateSessionSummary(
        agentEvent.sessionId,
        agentEvent.summary,
      );
    } else if (agentEvent.type === "approval-request") {
      this.runtimes.trackApproval(
        agentEvent.requestId,
        ownerId,
        agentEvent.sessionId,
        agentEvent,
      );
      const turn = this.turnAuthors.current(agentEvent.sessionId);
      this.reportToParent(agentEvent.sessionId, "awaiting-approval", turn);
      this.reportToWatchers(agentEvent.sessionId, "awaiting-approval", turn);
    } else if (agentEvent.type === "approval-explanation") {
      this.runtimes.explainApproval(agentEvent);
    } else if (agentEvent.type === "approval-decided") {
      this.runtimes.forgetApproval(agentEvent.requestId);
    } else if (agentEvent.type === "questionnaire-request") {
      this.runtimes.trackQuestionnaire(
        agentEvent.requestId,
        ownerId,
        agentEvent.sessionId,
        agentEvent,
      );
    } else if (agentEvent.type === "questionnaire-decided") {
      this.runtimes.forgetQuestionnaire(agentEvent.requestId);
    } else if (
      agentEvent.type === "run-state" &&
      agentEvent.state === "aborting"
    ) {
      this.abortsInFlight.set(
        agentEvent.sessionId,
        this.agentStops.get(agentEvent.sessionId) ?? "user",
      );
    }
    const finished =
      agentEvent.type === "run-state" &&
      (agentEvent.state === "idle" || agentEvent.state === "failed");
    const turn = finished && this.turnAuthors.end(agentEvent.sessionId);
    let teleportProjectId: string | undefined;
    const aborted = finished
      ? this.abortsInFlight.get(agentEvent.sessionId)
      : undefined;
    if (finished) {
      void this.assistant
        .turnEnded(
          agentEvent.sessionId,
          agentEvent.type === "run-state" && agentEvent.state === "failed"
            ? "failed"
            : "idle",
          aborted !== undefined,
        )
        .catch((error: unknown) =>
          console.error("Failed to deliver an Assistant reminder.", error),
        );
      this.abortsInFlight.delete(agentEvent.sessionId);
      teleportProjectId = this.runtimes.takeScheduledTeleport(
        agentEvent.sessionId,
      );
      this.runtimes.clearSessionInteractions(agentEvent.sessionId);
    }
    this.sendSessionEvent(ownerId, agentEvent);
    // A new session, a new title, or a finished run moves it in every list.
    // The agent sends `session-updated` once a user message is saved and for
    // other entries Pi reports, so those are throttled per window; a finished
    // run sends what is pending at once.
    if (agentEvent.type === "session-updated")
      this.sessionListChanges.notify(ownerId);
    else if (finished && !this.sessionListChanges.flush(ownerId))
      this.notifyLibraryChanged("sessions", ownerId);
    const report = (moved?: MovedSession): void => {
      if (!turn) return;
      const state =
        aborted === "user"
          ? "stopped"
          : agentEvent.state === "failed"
            ? "failed"
            : "finished";
      // Who stopped it itself knows what happened; a stop by another
      // session reads as an ordinary end of the turn.
      if (aborted !== "parent")
        this.reportToParent(agentEvent.sessionId, state, turn, moved);
      if (aborted !== "watcher")
        this.reportToWatchers(agentEvent.sessionId, state, turn, moved);
    };
    if (teleportProjectId) {
      const { sessionId } = agentEvent;
      const title = this.runtimes.summaryOfLiveSession(sessionId)?.name;
      // Who still follows it there hears of the turn it moved in.
      void this.teleportSession(sessionId, teleportProjectId).then((moved) =>
        report(
          moved
            ? { projectId: teleportProjectId, ...(title ? { title } : {}) }
            : undefined,
        ),
      );
    } else report();
    const scheduled = finished && this.afterReply.get(agentEvent.sessionId);
    if (scheduled) {
      this.afterReply.delete(agentEvent.sessionId);
      void scheduled().catch((error: unknown) =>
        console.error("Failed to apply a change the agent asked for.", error),
      );
    }
  }

  /**
   * A side chat's events go only to the window that opened it. Its tools ask
   * the host on behalf of the conversation it forked; it can never move.
   */
  private routeSideChatEvent(
    agentEvent: PineAgentEvent,
    sideChat: { clientId: number; parentSessionId: string },
  ): void {
    if (agentEvent.type === "run-state" && agentEvent.state === "idle")
      this.sessionMoves.sessionsChanged();
    if (agentEvent.type === "host-request") {
      const parentOwner = this.runtimes.controllerOfSession(
        sideChat.parentSessionId,
      );
      if (
        agentEvent.request.kind === "teleport" ||
        agentEvent.request.kind === "project" ||
        // A side chat does not inherit its conversation's live transcript.
        agentEvent.request.kind === "live-context" ||
        (agentEvent.request.kind === "session" &&
          !SIDE_CHAT_SESSION_OPS.has(agentEvent.request.operation.op)) ||
        parentOwner === undefined
      ) {
        this.agentHost.respondHostRequest(agentEvent.requestId, {
          ok: false,
          error: "A side chat cannot do this.",
        });
        return;
      }
      void this.answerHostRequest(
        { ...agentEvent, sessionId: sideChat.parentSessionId },
        parentOwner,
      );
      return;
    }
    if (agentEvent.type === "present-file") return;
    this.sendClientEvent(
      sideChat.clientId,
      SIDE_CHAT_EVENT_CHANNEL,
      agentEvent,
    );
  }

  /**
   * Resolve a presented file into a tab target and forward it to its client.
   * The renderer only ever sees the resolved target: the core is the only
   * place that knows which project folder a path belongs to, and the only
   * place allowed to grant read access to a file outside those folders.
   */
  private async forwardPresentedFile(
    event: Extract<PineAgentEvent, { type: "present-file" }>,
    ownerId: number,
  ): Promise<void> {
    const target = await this.runtimes.resolvePresentTarget(
      event.sessionId,
      event.path,
    );
    // An unresolvable path (folder removed, file deleted, project gone) never
    // becomes a tab, so the renderer cannot be handed a raw absolute path.
    if (!target) return;
    const projectId = this.runtimes.projectOfLiveSession(event.sessionId)?.id;
    if (!projectId) return;
    if (target.source === "presented")
      this.presentedFiles.remember(ownerId, target.path);
    this.sendSessionEvent(ownerId, {
      ...event,
      projectId,
      target,
    } satisfies PinePresentFileEvent);
  }

  /** The folders that attached projects share, as their settings are now. */
  private async answerAttachedProjects(
    sessionId: string,
    requestId: string,
    projectIds: readonly string[],
  ): Promise<void> {
    const found = await Promise.all(
      projectIds
        .filter((id) => !isTemporaryWorkspace(id))
        .map((id) => this.repository.get(id).catch(() => null)),
    );
    const projects = found.flatMap((project) =>
      project
        ? [
            {
              id: project.id,
              name: project.name,
              folders: project.folders
                .filter((folder) => folder.isAvailable)
                .map(({ access, path: folderPath }) => ({
                  access,
                  path: folderPath,
                })),
            },
          ]
        : [],
    );
    this.runtimes.setAttachedFolders(
      sessionId,
      projects.flatMap(({ folders }) => folders.map((folder) => folder.path)),
    );
    this.agentHost.respondHostRequest(requestId, {
      ok: true,
      response: { kind: "attached-projects", projects },
    });
  }

  /**
   * Answer a tool that needs the host: live workbench state, the project
   * library, or a confirmed move to another project. A move only checks and
   * records the target here; it happens once the session's current run ends.
   */
  private async answerHostRequest(
    event: Extract<PineAgentEvent, { type: "host-request" }>,
    ownerId: number,
  ): Promise<void> {
    if (event.request.kind === "automation") {
      await this.answerAutomationRequest(event, false);
      return;
    }
    if (event.request.kind === "session") {
      let sessionReply: AgentHostReply;
      try {
        const result = await answerSessionOperation(
          this,
          { sessionId: event.sessionId, ownerId },
          event.request.operation,
        );
        sessionReply = { ok: true, response: { kind: "session", result } };
        if (result.op === "start")
          this.tellWeChat((wechat) =>
            wechat.sessionSpawned(
              event.sessionId,
              result.sessionId,
              result.projectId,
            ),
          );
      } catch (error) {
        sessionReply = { ok: false, error: toErrorMessage(error) };
      }
      this.agentHost.respondHostRequest(event.requestId, sessionReply);
      return;
    }
    if (event.request.kind === "assistant") {
      let assistantReply: AgentHostReply;
      try {
        const result = await this.assistant.answer(
          { sessionId: event.sessionId, ownerId },
          event.request.operation,
        );
        assistantReply = { ok: true, response: { kind: "assistant", result } };
      } catch (error) {
        assistantReply = { ok: false, error: toErrorMessage(error) };
      }
      this.agentHost.respondHostRequest(event.requestId, assistantReply);
      return;
    }
    if (event.request.kind === "project") {
      let projectReply: AgentHostReply;
      try {
        const result = await answerProjectOperation(
          this,
          { sessionId: event.sessionId, ownerId },
          event.request.operation,
        );
        projectReply = { ok: true, response: { kind: "project", result } };
      } catch (error) {
        projectReply = { ok: false, error: toErrorMessage(error) };
      }
      this.agentHost.respondHostRequest(event.requestId, projectReply);
      return;
    }
    if (event.request.kind === "mcp") {
      const { operation } = event.request;
      let mcpReply: AgentHostReply;
      try {
        const projectId = this.runtimes.projectOfLiveSession(
          event.sessionId,
        )?.id;
        if (!projectId) throw new Error("This conversation has no project.");
        const result = await answerMcpOperation(
          this,
          { sessionId: event.sessionId, projectId },
          operation,
        );
        mcpReply = { ok: true, response: { kind: "mcp", result } };
      } catch (error) {
        mcpReply = { ok: false, error: toErrorMessage(error) };
      }
      this.agentHost.respondHostRequest(event.requestId, mcpReply);
      return;
    }
    const reply = await (async (): Promise<AgentHostReply> => {
      try {
        if (event.request.kind === "live-context") {
          const projectId = this.runtimes.projectOfLiveSession(
            event.sessionId,
          )?.id;
          const { operation } = event.request;
          // No Live Context here (the headless server): nothing to read.
          const result =
            projectId && this.host.liveContext
              ? await this.host.liveContext(
                  { projectId, sessionId: event.sessionId },
                  operation,
                )
              : operation.op === "increment"
                ? { op: "increment" as const, increment: null }
                : operation.op === "read"
                  ? { op: "read" as const, read: null }
                  : {
                      op: "capture" as const,
                      capture: {
                        outcome: "unavailable" as const,
                        reason: "platform" as const,
                      },
                    };
          return { ok: true, response: { kind: "live-context", result } };
        }
        if (event.request.kind === "video") {
          if (!this.host.decodeVideo) {
            throw new Error(
              "Video can only be read in the Pine desktop app, not on this server.",
            );
          }
          const controller = new AbortController();
          this.hostRequestAborts.set(event.requestId, controller);
          try {
            const result = await this.host.decodeVideo(
              event.request.request,
              controller.signal,
            );
            return { ok: true, response: { kind: "video", result } };
          } finally {
            this.hostRequestAborts.delete(event.requestId);
          }
        }
        if (event.request.kind === "workbench-state") {
          const state = await this.workbenchStateRequests.request(
            ownerId,
            event.sessionId,
            (request) => {
              if (ownerId === WEB_CLIENT_ID) {
                this.sendClientEvent(ownerId, SESSION_EVENT_CHANNEL, request);
                return;
              }
              if (
                !this.host.sendToClient(ownerId, SESSION_EVENT_CHANNEL, request)
              )
                throw new Error("The session's Pine window is unavailable.");
            },
          );
          return { ok: true, response: { kind: "workbench-state", state } };
        }
        if (event.request.kind === "approximate-location") {
          const enabled =
            (await readPineAgentSettings(this.agentDirectory))
              .approximateLocationEnabled ??
            DEFAULT_APPROXIMATE_LOCATION_ENABLED;
          return {
            ok: true,
            response: {
              kind: "approximate-location",
              location: enabled ? await this.location().current() : null,
            },
          };
        }
        const projects = (await this.repository.list()).filter(
          (project) => !isTemporaryWorkspace(project.id),
        );
        if (event.request.kind === "list-projects") {
          const currentId = this.runtimes.projectOfLiveSession(
            event.sessionId,
          )?.id;
          return {
            ok: true,
            response: {
              kind: "list-projects",
              projects: projects.map((project) =>
                agentHostProject(project, currentId),
              ),
            },
          };
        }
        if (event.request.kind !== "teleport")
          throw new Error("Unknown host request.");
        const { projectId } = event.request;
        const project = projects.find(
          (candidate) => candidate.id === projectId,
        );
        if (!project) throw new Error("That project does not exist.");
        const defaultFolder = project.folders.find(
          (folder) => folder.id === project.defaultFolderId,
        );
        if (!defaultFolder?.isAvailable)
          throw new Error("The project's default folder is unavailable.");
        this.runtimes.scheduleTeleport(event.sessionId, project.id);
        return {
          ok: true,
          response: {
            kind: "teleport",
            projectName: project.name,
            cwd: defaultFolder.path,
          },
        };
      } catch (error) {
        return { ok: false, error: toErrorMessage(error) };
      }
    })();
    this.agentHost.respondHostRequest(event.requestId, reply);
  }

  private async answerAutomationRequest(
    event: Extract<PineAgentEvent, { type: "host-request" }>,
    isRun: boolean,
  ): Promise<void> {
    let reply: AgentHostReply;
    try {
      if (event.request.kind !== "automation")
        throw new Error("Automation runs cannot use this tool.");
      const projectId = isRun
        ? this.automations.projectOfRun(event.sessionId)
        : this.runtimes.projectOfLiveSession(event.sessionId)?.id;
      // No Project is a project too: its automations live with its workspace.
      if (!projectId) throw new Error("This conversation has no project.");
      const result = await answerAutomationOperation(
        this,
        {
          sessionId: event.sessionId,
          projectId,
          yolo:
            this.runtimes.approvalModeOfLiveSession(event.sessionId) === "YOLO",
        },
        event.request.operation,
        isRun,
      );
      reply = { ok: true, response: { kind: "automation", result } };
    } catch (error) {
      reply = { ok: false, error: toErrorMessage(error) };
    }
    this.agentHost.respondHostRequest(event.requestId, reply);
  }

  /** Whether the session is in the project now. */
  private async teleportSession(
    sessionId: string,
    projectId: string,
  ): Promise<boolean> {
    let isMoved = false;
    try {
      const project = await this.repository.open(projectId);
      const dataPaths = this.repository.dataPaths(projectId);
      const recipients = this.runtimes.clientsOfSession(sessionId);
      const { fromProjectId, webContentsId } =
        await this.runtimes.teleportSession(sessionId, project, dataPaths);
      isMoved = true;
      this.tellWeChat((wechat) =>
        wechat.sessionMoved(sessionId, fromProjectId, projectId),
      );
      await moveSessionLinks(this, sessionId, fromProjectId, projectId);
      // The session has already moved; failing to carry its pin must not
      // keep the windows from hearing about it.
      await movePin(this, sessionId, fromProjectId, projectId).catch(
        (error: unknown) =>
          console.error("Failed to keep a moved session pinned.", error),
      );
      for (const clientId of recipients)
        await this.runtimes.share(clientId, project, dataPaths);
      this.sendSessionEvent(
        webContentsId,
        {
          type: "session-teleported",
          sessionId,
          fromProjectId,
          projectId,
        } satisfies PineSessionTeleportedEvent,
        recipients,
      );
    } catch (error) {
      console.error("Failed to move a session to another project.", error);
    }
    return isMoved;
  }
}

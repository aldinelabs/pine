import path from "node:path";
import { z } from "zod";
import {
  readPineAgentSettings,
  writeApproximateLocationEnabled,
  writeAttentionNotificationsEnabled,
  writeAutoApprovalSettings,
  writeCompletionSignalMode,
  writeContextCompactionRoute,
  writeContextCompactionStrategy,
  writeConnectionReportsEnabled,
  writeDiagnosticLoggingEnabled,
  writeNetworkProxySettings,
  writePiProvidersSetting,
  writePineUserProfile,
  writeToolGroupEnabled,
} from "../../../agent/pineSettings";
import { keepOwnSetting } from "../../../agent/agentDefaults";
import {
  AGENT_DEFAULT_IDS,
  type AgentDefaultId,
} from "../../../shared/agentDefaults";
import { TOOL_GROUP_ID_PREFIX } from "../../../shared/syncedSettings";
import {
  DEFAULT_NETWORK_PROXY_SETTINGS,
  GET_NETWORK_PROXY_CHANNEL,
  SET_NETWORK_PROXY_CHANNEL,
  isNetworkProxySettings,
  type PineNetworkProxySettings,
} from "../../../shared/networkProxy";
import {
  DEFAULT_CONNECTION_REPORTS_ENABLED,
  GET_CONNECTION_REPORTS_CHANNEL,
  SET_CONNECTION_REPORTS_CHANNEL,
  type SetConnectionReportsResult,
} from "../../../shared/connectionReports";
import {
  GET_PI_PROVIDERS_CHANNEL,
  SET_PI_PROVIDERS_CHANNEL,
  type PiProvidersStatus,
} from "../../../shared/piProviders";
import {
  GET_TOOL_GROUPS_CHANNEL,
  PINE_TOOL_GROUP_IDS,
  SET_TOOL_GROUP_ENABLED_CHANNEL,
  resolvePineToolGroups,
  type PineToolGroups,
} from "../../../shared/toolGroups";
import {
  DEFAULT_APPROXIMATE_LOCATION_ENABLED,
  GET_APPROXIMATE_LOCATION_CHANNEL,
  SET_APPROXIMATE_LOCATION_CHANNEL,
  type SetApproximateLocationResult,
} from "../../../shared/approximateLocation";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  DEFAULT_CONTEXT_COMPACTION_ROUTE,
  DEFAULT_CONTEXT_COMPACTION_STRATEGY,
  GET_ATTENTION_NOTIFICATIONS_CHANNEL,
  GET_AUTO_APPROVAL_SETTINGS_CHANNEL,
  GET_COMPLETION_SIGNAL_CHANNEL,
  GET_CONTEXT_COMPACTION_ROUTE_CHANNEL,
  GET_CONTEXT_COMPACTION_STRATEGY_CHANNEL,
  GET_DIAGNOSTIC_LOGGING_CHANNEL,
  PINE_COMPLETION_SIGNAL_MODES,
  SET_ATTENTION_NOTIFICATIONS_CHANNEL,
  SET_AUTO_APPROVAL_SETTINGS_CHANNEL,
  SET_COMPLETION_SIGNAL_CHANNEL,
  SET_CONTEXT_COMPACTION_ROUTE_CHANNEL,
  SET_CONTEXT_COMPACTION_STRATEGY_CHANNEL,
  SET_DIAGNOSTIC_LOGGING_CHANNEL,
  isPineAutoApprovalSettings,
  normalizeAutoApprovalSettings,
  type PineAutoApprovalSettings,
  type PineCompletionSignalMode,
  type PineContextCompactionRoute,
  type PineContextCompactionStrategy,
  type SetAttentionNotificationsResult,
  type SetCompletionSignalResult,
  type SetContextCompactionRouteResult,
  type SetContextCompactionStrategyResult,
  type SetDiagnosticLoggingResult,
} from "../../../shared/preferences";
import {
  GET_WEB_SERVICE_STATUS_CHANNEL,
  SET_WEB_SERVICE_CHANNEL,
  type WebServiceStatus,
} from "../../../shared/webService";
import {
  GET_USER_PROFILE_CHANNEL,
  SET_USER_PROFILE_CHANNEL,
  createDefaultPineUserProfile,
  type PineUserProfile,
  type SetUserProfileResult,
} from "../../../shared/userProfile";
import {
  GET_EXCHANGE_RATES_CHANNEL,
  type PineCurrencyInfo,
} from "../../../shared/currency";
import {
  GET_USAGE_REPORT_CHANNEL,
  type UsageReport,
} from "../../../shared/usage";
import { GET_APP_VERSION_CHANNEL } from "../../../shared/window";
import type { PineCore } from "../pineCore";
import {
  SetContextCompactionRouteRequestSchema,
  SetContextCompactionStrategyRequestSchema,
  SetWebServiceRequestSchema,
  TimeZoneSchema,
  UserProfileSchema,
} from "../requestSchemas";

const UsageReportRequestSchema = z.object({ timeZone: TimeZoneSchema });

const SetPiProvidersRequestSchema = z.object({
  enabled: z.boolean(),
  agentDir: z
    .string()
    .min(1)
    .max(4_096)
    .refine((folder) => path.isAbsolute(folder))
    .nullable()
    .optional(),
});

/** Saves the Pi providers setting and has the agent re-read Pi's models.json. */
export async function setPiProviders(
  core: PineCore,
  request: unknown,
): Promise<PiProvidersStatus> {
  const { enabled, agentDir } = SetPiProvidersRequestSchema.parse(request);
  const current = (await readPineAgentSettings(core.agentDirectory))
    .piProviders;
  const nextDir = agentDir === undefined ? current?.agentDir : agentDir;
  await writePiProvidersSetting(core.agentDirectory, {
    enabled,
    ...(nextDir ? { agentDir: nextDir } : {}),
  });
  return core.runtimes.syncPiProviders();
}

export function registerSettingsRequests(core: PineCore): void {
  const settings = () => readPineAgentSettings(core.agentDirectory);
  /** Before saving what the person chooses. */
  const keepOwn = (id: AgentDefaultId) =>
    keepOwnSetting(core.agentDirectory, id, core.flags.agentDefaults);

  core.handle(GET_APP_VERSION_CHANNEL, (): string => core.host.version);

  core.handle(
    GET_EXCHANGE_RATES_CHANNEL,
    async (): Promise<PineCurrencyInfo> => ({
      rates: await core.exchangeRates.get(),
      systemRegion: core.host.systemRegion ?? null,
    }),
  );

  core.handle(
    GET_USAGE_REPORT_CHANNEL,
    async (_context, request: unknown): Promise<UsageReport> => {
      const { timeZone } = UsageReportRequestSchema.parse(request);
      return core.usage.report(timeZone);
    },
  );

  core.handle(GET_WEB_SERVICE_STATUS_CHANNEL, (): WebServiceStatus =>
    core.credentials.status(),
  );

  core.handle(
    SET_WEB_SERVICE_CHANNEL,
    async (_context, request: unknown): Promise<WebServiceStatus> => {
      const choice = SetWebServiceRequestSchema.parse(request);
      if (choice.provider === "octavo" && !core.account?.isSignedIn)
        throw new Error("Octavo needs a signed-in Aldine Account.");
      await core.credentials.setService(choice);
      await core.runtimes.setWebService(core.credentials.getService());
      return core.credentials.status();
    },
  );

  core.handle(
    GET_USER_PROFILE_CHANNEL,
    async (): Promise<PineUserProfile> =>
      (await settings()).userProfile ?? createDefaultPineUserProfile(),
  );

  core.handle(
    SET_USER_PROFILE_CHANNEL,
    async (_context, profile: unknown): Promise<SetUserProfileResult> => {
      const parsed = UserProfileSchema.parse(profile);
      await writePineUserProfile(
        core.agentDirectory,
        parsed satisfies PineUserProfile,
      );
      return { updated: true };
    },
  );

  core.handle(
    GET_AUTO_APPROVAL_SETTINGS_CHANNEL,
    async (): Promise<PineAutoApprovalSettings> =>
      (await core.agentSettings()).autoApproval ?? {
        ...DEFAULT_AUTO_APPROVAL_SETTINGS,
      },
  );

  core.handle(
    SET_AUTO_APPROVAL_SETTINGS_CHANNEL,
    async (_context, request: unknown): Promise<PineAutoApprovalSettings> => {
      const parsed = z
        .custom<PineAutoApprovalSettings>(isPineAutoApprovalSettings)
        .parse(request);
      const { autoApproval: saved } = await settings();
      if (parsed.strategyChosen) await keepOwn("approvalStrategy");
      // Picking a model says nothing about the strategy.
      const { strategy, strategyChosen } = parsed.strategyChosen
        ? parsed
        : (saved ?? DEFAULT_AUTO_APPROVAL_SETTINGS);
      await writeAutoApprovalSettings(
        core.agentDirectory,
        normalizeAutoApprovalSettings({ ...parsed, strategy, strategyChosen }),
      );
      return (
        (await core.agentSettings()).autoApproval ?? {
          ...DEFAULT_AUTO_APPROVAL_SETTINGS,
        }
      );
    },
  );

  core.handle(
    GET_CONTEXT_COMPACTION_STRATEGY_CHANNEL,
    async (): Promise<PineContextCompactionStrategy> =>
      (await core.agentSettings()).contextCompactionStrategy ??
      DEFAULT_CONTEXT_COMPACTION_STRATEGY,
  );

  core.handle(
    SET_CONTEXT_COMPACTION_STRATEGY_CHANNEL,
    async (
      _context,
      request: unknown,
    ): Promise<SetContextCompactionStrategyResult> => {
      const { strategy } =
        SetContextCompactionStrategyRequestSchema.parse(request);
      await keepOwn("contextCompactionStrategy");
      await writeContextCompactionStrategy(core.agentDirectory, strategy);
      await core.runtimes.setContextCompactionStrategy(strategy);
      return { updated: true };
    },
  );

  core.handle(
    GET_CONTEXT_COMPACTION_ROUTE_CHANNEL,
    async (): Promise<PineContextCompactionRoute> =>
      (await core.agentSettings()).contextCompactionRoute ??
      DEFAULT_CONTEXT_COMPACTION_ROUTE,
  );

  core.handle(
    SET_CONTEXT_COMPACTION_ROUTE_CHANNEL,
    async (
      _context,
      request: unknown,
    ): Promise<SetContextCompactionRouteResult> => {
      const { route } = SetContextCompactionRouteRequestSchema.parse(request);
      await keepOwn("contextCompactionRoute");
      await writeContextCompactionRoute(core.agentDirectory, route);
      await core.runtimes.setContextCompactionRoute(route);
      return { updated: true };
    },
  );

  core.handle(
    GET_COMPLETION_SIGNAL_CHANNEL,
    (): PineCompletionSignalMode => core.completionSignalMode,
  );

  core.handle(
    SET_COMPLETION_SIGNAL_CHANNEL,
    async (_context, request: unknown): Promise<SetCompletionSignalResult> => {
      const { mode } = z
        .object({ mode: z.enum(PINE_COMPLETION_SIGNAL_MODES) })
        .parse(request);
      await writeCompletionSignalMode(core.agentDirectory, mode);
      core.completionSignalMode = mode;
      return { mode };
    },
  );

  core.handle(
    GET_ATTENTION_NOTIFICATIONS_CHANNEL,
    (): boolean => core.attentionNotificationsEnabled,
  );

  core.handle(
    SET_ATTENTION_NOTIFICATIONS_CHANNEL,
    async (
      _context,
      request: unknown,
    ): Promise<SetAttentionNotificationsResult> => {
      const { enabled } = z.object({ enabled: z.boolean() }).parse(request);
      await writeAttentionNotificationsEnabled(core.agentDirectory, enabled);
      core.attentionNotificationsEnabled = enabled;
      core.host.attentionNotificationsChanged?.(enabled);
      return { enabled };
    },
  );

  core.handle(GET_TOOL_GROUPS_CHANNEL, async (): Promise<PineToolGroups> =>
    resolvePineToolGroups((await core.agentSettings()).toolGroups),
  );

  // Open sessions pick the change up when their next run starts.
  core.handle(
    SET_TOOL_GROUP_ENABLED_CHANNEL,
    async (_context, request: unknown): Promise<PineToolGroups> => {
      const { id, enabled } = z
        .object({ id: z.enum(PINE_TOOL_GROUP_IDS), enabled: z.boolean() })
        .parse(request);
      const served = AGENT_DEFAULT_IDS.find(
        (candidate) => candidate === `${TOOL_GROUP_ID_PREFIX}${id}`,
      );
      if (served) await keepOwn(served);
      await writeToolGroupEnabled(core.agentDirectory, id, enabled);
      return resolvePineToolGroups((await core.agentSettings()).toolGroups);
    },
  );

  core.handle(
    GET_APPROXIMATE_LOCATION_CHANNEL,
    async (): Promise<boolean> =>
      (await settings()).approximateLocationEnabled ??
      DEFAULT_APPROXIMATE_LOCATION_ENABLED,
  );

  core.handle(
    SET_APPROXIMATE_LOCATION_CHANNEL,
    async (
      _context,
      request: unknown,
    ): Promise<SetApproximateLocationResult> => {
      const { enabled } = z.object({ enabled: z.boolean() }).parse(request);
      await writeApproximateLocationEnabled(core.agentDirectory, enabled);
      if (enabled) void core.location().refresh();
      return { enabled };
    },
  );

  core.handle(
    GET_NETWORK_PROXY_CHANNEL,
    async (): Promise<PineNetworkProxySettings> =>
      (await settings()).networkProxy ?? { ...DEFAULT_NETWORK_PROXY_SETTINGS },
  );

  core.handle(
    SET_NETWORK_PROXY_CHANNEL,
    async (_context, request: unknown): Promise<PineNetworkProxySettings> => {
      const { mode, url, bypass } = z
        .custom<PineNetworkProxySettings>(isNetworkProxySettings)
        .parse(request);
      const next = { mode, url, bypass };
      // Applied first: a proxy this computer cannot use is not saved.
      await core.applyNetworkProxy(next);
      await writeNetworkProxySettings(core.agentDirectory, next);
      return next;
    },
  );

  core.handle(
    GET_CONNECTION_REPORTS_CHANNEL,
    async (): Promise<boolean> =>
      (await settings()).connectionReportsEnabled ??
      DEFAULT_CONNECTION_REPORTS_ENABLED,
  );

  core.handle(
    SET_CONNECTION_REPORTS_CHANNEL,
    async (_context, request: unknown): Promise<SetConnectionReportsResult> => {
      const { enabled } = z.object({ enabled: z.boolean() }).parse(request);
      // Saved first: a refusal must hold even if the agent cannot be told.
      await writeConnectionReportsEnabled(core.agentDirectory, enabled);
      await core.applyConnectionReports(enabled);
      return { enabled };
    },
  );

  core.handle(GET_PI_PROVIDERS_CHANNEL, (): Promise<PiProvidersStatus> =>
    core.runtimes.getPiProvidersStatus(),
  );

  core.handle(
    SET_PI_PROVIDERS_CHANNEL,
    (_context, request: unknown): Promise<PiProvidersStatus> =>
      setPiProviders(core, request),
  );

  core.handle(
    GET_DIAGNOSTIC_LOGGING_CHANNEL,
    (): boolean => core.diagnostics.isEnabled,
  );

  core.handle(
    SET_DIAGNOSTIC_LOGGING_CHANNEL,
    async (_context, request: unknown): Promise<SetDiagnosticLoggingResult> => {
      const { enabled } = z.object({ enabled: z.boolean() }).parse(request);
      await writeDiagnosticLoggingEnabled(core.agentDirectory, enabled);
      await core.diagnostics.setEnabled(enabled);
      if (enabled) {
        core.diagnostics.record("diagnostics:enabled", {
          version: core.host.version,
          ...core.host.runtime,
          platform: process.platform,
        });
      }
      return { enabled };
    },
  );
}

import { OCTAVO_ACCOUNT_PROVIDER_ID } from "./octavo";
import type { OctavoPick } from "./octavoDefaults";

export const GET_CONTEXT_COMPACTION_STRATEGY_CHANNEL =
  "preferences:get-context-compaction-strategy" as const;
export const SET_CONTEXT_COMPACTION_STRATEGY_CHANNEL =
  "preferences:set-context-compaction-strategy" as const;
export const GET_CONTEXT_COMPACTION_ROUTE_CHANNEL =
  "preferences:get-context-compaction-route" as const;
export const SET_CONTEXT_COMPACTION_ROUTE_CHANNEL =
  "preferences:set-context-compaction-route" as const;
export const GET_DIAGNOSTIC_LOGGING_CHANNEL =
  "preferences:get-diagnostic-logging" as const;
export const SET_DIAGNOSTIC_LOGGING_CHANNEL =
  "preferences:set-diagnostic-logging" as const;
export const GET_COMPLETION_SIGNAL_CHANNEL =
  "preferences:get-completion-signal" as const;
export const SET_COMPLETION_SIGNAL_CHANNEL =
  "preferences:set-completion-signal" as const;
export const GET_ATTENTION_NOTIFICATIONS_CHANNEL =
  "preferences:get-attention-notifications" as const;
export const SET_ATTENTION_NOTIFICATIONS_CHANNEL =
  "preferences:set-attention-notifications" as const;
/** Main → renderer: a run finished and the completion sound should play. */
export const COMPLETION_SOUND_EVENT_CHANNEL =
  "preferences:completion-sound" as const;
export const GET_AUTO_APPROVAL_SETTINGS_CHANNEL =
  "preferences:get-auto-approval-settings" as const;
export const SET_AUTO_APPROVAL_SETTINGS_CHANNEL =
  "preferences:set-auto-approval-settings" as const;

export interface PineAutoApprovalSettings extends OctavoPick {
  strategy: "model" | "decisions";
  /**
   * The person chose the strategy. Without it, "model" is only the default:
   * it was saved along with a model. "decisions" always was a choice.
   */
  strategyChosen?: boolean;
  /** The strategy is a default Aldine Account sent; never saved. */
  isServedStrategy?: boolean;
  decisionsModel: string;
  /** Whose model it is; absent for OpenRouter. */
  decisionsProviderId?: typeof OCTAVO_ACCOUNT_PROVIDER_ID;
}

export const DEFAULT_AUTO_APPROVAL_SETTINGS: PineAutoApprovalSettings = {
  strategy: "model",
  decisionsModel: "typesafe/jev-1.13",
};

export function isPineAutoApprovalSettings(
  value: unknown,
): value is PineAutoApprovalSettings {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const settings = value as Record<string, unknown>;
  return (
    (settings.strategy === "model" || settings.strategy === "decisions") &&
    (settings.strategyChosen === undefined ||
      typeof settings.strategyChosen === "boolean") &&
    typeof settings.decisionsModel === "string" &&
    settings.decisionsModel.trim().length > 0 &&
    settings.decisionsModel.length <= 256 &&
    (settings.decisionsProviderId === undefined ||
      settings.decisionsProviderId === OCTAVO_ACCOUNT_PROVIDER_ID) &&
    (settings.followsOctavo === undefined ||
      typeof settings.followsOctavo === "boolean")
  );
}

/** The settings as Pine keeps them, without anything else in the object. */
export function normalizeAutoApprovalSettings({
  strategy,
  strategyChosen,
  decisionsModel,
  decisionsProviderId,
  followsOctavo,
}: PineAutoApprovalSettings): PineAutoApprovalSettings {
  return {
    strategy,
    ...(strategyChosen ? { strategyChosen } : {}),
    decisionsModel: decisionsModel.trim(),
    ...(decisionsProviderId ? { decisionsProviderId } : {}),
    ...(decisionsProviderId && followsOctavo !== undefined
      ? { followsOctavo }
      : {}),
  };
}

export interface SetDiagnosticLoggingRequest {
  enabled: boolean;
}

export interface SetDiagnosticLoggingResult {
  enabled: boolean;
}

export interface SetCompletionSignalRequest {
  mode: PineCompletionSignalMode;
}

export interface SetCompletionSignalResult {
  mode: PineCompletionSignalMode;
}

export interface SetAttentionNotificationsRequest {
  enabled: boolean;
}

export interface SetAttentionNotificationsResult {
  enabled: boolean;
}

/** Notify about pending approvals and questions while Pine is in the background. */
export const DEFAULT_ATTENTION_NOTIFICATIONS_ENABLED = true;

/** How Pine signals finished work while the user is elsewhere. */
export const PINE_COMPLETION_SIGNAL_MODES = [
  "off",
  "notification",
  "notification-sound",
] as const;

export type PineCompletionSignalMode =
  (typeof PINE_COMPLETION_SIGNAL_MODES)[number];

export function isPineCompletionSignalMode(
  value: unknown,
): value is PineCompletionSignalMode {
  return (PINE_COMPLETION_SIGNAL_MODES as readonly unknown[]).includes(value);
}

/** Notify without a sound unless the user chose otherwise. */
export const DEFAULT_COMPLETION_SIGNAL_MODE: PineCompletionSignalMode =
  "notification";

export type PineContextCompactionStrategy = "passive" | "recommended";

export const DEFAULT_CONTEXT_COMPACTION_STRATEGY =
  "recommended" satisfies PineContextCompactionStrategy;

export function isPineContextCompactionStrategy(
  value: unknown,
): value is PineContextCompactionStrategy {
  return value === "passive" || value === "recommended";
}

export interface SetContextCompactionStrategyRequest {
  strategy: PineContextCompactionStrategy;
}

export interface SetContextCompactionStrategyResult {
  updated: boolean;
}

/** How compaction summaries are produced: an LLM call or pi-vcc's extraction. */
export type PineContextCompactionRoute = "model" | "semantic";

export const DEFAULT_CONTEXT_COMPACTION_ROUTE =
  "model" satisfies PineContextCompactionRoute;

export function isPineContextCompactionRoute(
  value: unknown,
): value is PineContextCompactionRoute {
  return value === "model" || value === "semantic";
}

export interface SetContextCompactionRouteRequest {
  route: PineContextCompactionRoute;
}

export interface SetContextCompactionRouteResult {
  updated: boolean;
}

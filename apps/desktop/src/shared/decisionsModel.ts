import { OCTAVO_ACCOUNT_PROVIDER_ID } from "./octavo";
import { followsOctavo } from "./octavoDefaults";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  type PineAutoApprovalSettings,
} from "./preferences";

/**
 * The settings with the Decisions model that is really used. Without a pick,
 * that is OpenRouter's default model or, while OpenRouter is not connected,
 * the first one Octavo offers the signed-in account. That one also takes the
 * place of a pick of Octavo's default and of a model it no longer lists. A test
 * model is only used when picked.
 *
 * Screening that is on by Aldine's default runs on Octavo's models alone, and
 * without one the approval model reviews: nobody asked for another service.
 */
export function effectiveDecisionsSettings(
  settings: PineAutoApprovalSettings,
  isOpenRouterConfigured: boolean,
  /** In Octavo's order; empty while its list is not known. */
  octavoModels: readonly { id: string; isTest?: boolean }[],
): PineAutoApprovalSettings {
  const octavoModelId = octavoModels.find(({ isTest }) => !isTest)?.id;
  if (settings.isServedStrategy && settings.strategy === "decisions") {
    if (!octavoModelId) return { ...settings, strategy: "model" };
    const isPicked =
      settings.decisionsProviderId === OCTAVO_ACCOUNT_PROVIDER_ID &&
      !settings.followsOctavo &&
      octavoModels.some(({ id }) => id === settings.decisionsModel);
    return isPicked
      ? settings
      : {
          ...settings,
          decisionsModel: octavoModelId,
          decisionsProviderId: OCTAVO_ACCOUNT_PROVIDER_ID,
        };
  }
  const isUnpicked =
    !settings.decisionsProviderId &&
    settings.decisionsModel === DEFAULT_AUTO_APPROVAL_SETTINGS.decisionsModel;
  const isGone =
    settings.decisionsProviderId === OCTAVO_ACCOUNT_PROVIDER_ID &&
    !octavoModels.some(({ id }) => id === settings.decisionsModel);
  const isFollowing = followsOctavo({
    providerId: settings.decisionsProviderId,
    followsOctavo: settings.followsOctavo,
  });
  return ((isUnpicked && !isOpenRouterConfigured) || isGone || isFollowing) &&
    octavoModelId &&
    octavoModelId !== settings.decisionsModel
    ? {
        ...settings,
        decisionsModel: octavoModelId,
        decisionsProviderId: OCTAVO_ACCOUNT_PROVIDER_ID,
      }
    : settings;
}

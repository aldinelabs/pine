import { OCTAVO_ACCOUNT_PROVIDER_ID } from "./octavo";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  type PineAutoApprovalSettings,
} from "./preferences";

/**
 * The settings with the Decisions model that is really used. Without a pick,
 * that is OpenRouter's default model or, while OpenRouter is not connected,
 * the first one Octavo offers the signed-in account. That one also takes the
 * place of a picked model that Octavo no longer lists.
 */
export function effectiveDecisionsSettings(
  settings: PineAutoApprovalSettings,
  isOpenRouterConfigured: boolean,
  /** In Octavo's order; empty while its list is not known. */
  octavoModelIds: readonly string[],
): PineAutoApprovalSettings {
  const [octavoModelId] = octavoModelIds;
  const isUnpicked =
    !settings.decisionsProviderId &&
    settings.decisionsModel === DEFAULT_AUTO_APPROVAL_SETTINGS.decisionsModel;
  const isGone =
    settings.decisionsProviderId === OCTAVO_ACCOUNT_PROVIDER_ID &&
    !octavoModelIds.includes(settings.decisionsModel);
  return ((isUnpicked && !isOpenRouterConfigured) || isGone) && octavoModelId
    ? {
        ...settings,
        decisionsModel: octavoModelId,
        decisionsProviderId: OCTAVO_ACCOUNT_PROVIDER_ID,
      }
    : settings;
}

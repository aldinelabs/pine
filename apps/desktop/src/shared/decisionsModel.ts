import { OCTAVO_ACCOUNT_PROVIDER_ID } from "./octavo";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  type PineAutoApprovalSettings,
} from "./preferences";

/**
 * The settings with the Decisions model that is really used. Without a pick,
 * that is OpenRouter's default model or, while OpenRouter is not connected,
 * the first one Octavo offers the signed-in account.
 */
export function effectiveDecisionsSettings(
  settings: PineAutoApprovalSettings,
  isOpenRouterConfigured: boolean,
  octavoModelId: string | undefined,
): PineAutoApprovalSettings {
  const isUnpicked =
    !settings.decisionsProviderId &&
    settings.decisionsModel === DEFAULT_AUTO_APPROVAL_SETTINGS.decisionsModel;
  return isUnpicked && !isOpenRouterConfigured && octavoModelId
    ? {
        ...settings,
        decisionsModel: octavoModelId,
        decisionsProviderId: OCTAVO_ACCOUNT_PROVIDER_ID,
      }
    : settings;
}

import type { PineToolGroupId } from "./toolGroups";
import type { PineUserProfile } from "./userProfile";
import {
  COMPOSER_GLOW_PREFERENCE_KEY,
  CURRENCY_PREFERENCE_KEY,
  FONT_SIZE_PREFERENCE_KEY,
  HELP_GUIDES_PREFERENCE_KEY,
  OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY,
  REPLY_SUGGESTIONS_PREFERENCE_KEY,
  REPLY_SUGGESTION_STYLE_PREFERENCE_KEY,
  SHOW_COST_PREFERENCE_KEY,
  STARTUP_ANIMATION_PREFERENCE_KEY,
  SWIPE_GESTURES_PREFERENCE_KEY,
  SYNCED_UI_PREFERENCE_KEYS as KEYS,
  TRANSCRIPT_MODE_PREFERENCE_KEY,
} from "./preferenceStorage";

/**
 * Every setting that follows the account, by the id it has in the cloud. An
 * id is never reused for something else. A setting that is not listed stays
 * on this computer: keys, the proxy, the microphone, paths, running in the
 * background, keeping awake, Remote Control, notifications, window layouts,
 * what was shown once, and whatever makes Pine ask less.
 */
export const SYNCED_PREFERENCES: Readonly<Record<string, string>> = {
  locale: KEYS.locale,
  currency: CURRENCY_PREFERENCE_KEY,
  theme: KEYS.theme,
  colorTheme: KEYS.colorTheme,
  sidebarVibrancy: KEYS.sidebarVibrancy,
  invertDocuments: KEYS.invertDocuments,
  fontSize: FONT_SIZE_PREFERENCE_KEY,
  composerGlow: COMPOSER_GLOW_PREFERENCE_KEY,
  startupAnimation: STARTUP_ANIMATION_PREFERENCE_KEY,
  transcriptMode: TRANSCRIPT_MODE_PREFERENCE_KEY,
  showCost: SHOW_COST_PREFERENCE_KEY,
  swipeGestures: SWIPE_GESTURES_PREFERENCE_KEY,
  helpGuides: HELP_GUIDES_PREFERENCE_KEY,
  replySuggestions: REPLY_SUGGESTIONS_PREFERENCE_KEY,
  replySuggestionStyle: REPLY_SUGGESTION_STYLE_PREFERENCE_KEY,
  modelFavorites: KEYS.modelFavorites,
  octavoInModelMenu: OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY,
};

export const SYNCED_AGENT_SETTINGS = [
  "defaultSessionModel",
  "utilityModel",
  "approvalModel",
  "promptRewriteModel",
  "liveTranslationModel",
  "imageModel",
  "videoModel",
  "autoApproval",
  "modelThinkingLevels",
  "contextCompactionStrategy",
  "contextCompactionRoute",
  "memoryEnabled",
  "keptDefaults",
] as const;
export type SyncedAgentSetting = (typeof SYNCED_AGENT_SETTINGS)[number];

export const SYNCED_PROFILE_FIELDS = [
  "nickname",
  "pronouns",
  "customPronouns",
  "personalDetails",
  "customInstructions",
  "communicationStyle",
  "technicalBackground",
  "workStyle",
  "monetMode",
  "interactiveAnswersEnabled",
  "interimAnswersEnabled",
] as const satisfies readonly (keyof PineUserProfile)[];

/**
 * Tools that act on this computer itself (the shell, its other apps, its
 * microphone) are switched on each computer.
 */
export const SYNCED_TOOL_GROUPS = [
  "web",
  "media",
  "workbench",
  "sessions",
  "projects",
  "skills",
  "automations",
  "mcp",
] as const satisfies readonly PineToolGroupId[];

export const PROFILE_ID_PREFIX = "profile.";
export const TOOL_GROUP_ID_PREFIX = "tools.";

/**
 * Synced, but no setting anyone sees: which of Aldine's defaults the person
 * already decided about. Asking which settings to keep leaves it out.
 */
export const UNLISTED_SETTING_IDS: readonly string[] = ["keptDefaults"];

/** The name Settings has for each, as message keys. */
const LABELS: Readonly<Record<string, string>> = {
  locale: "language",
  currency: "currency",
  theme: "appearance",
  colorTheme: "defaultColorTheme",
  sidebarVibrancy: "sidebarVibrancy",
  invertDocuments: "invertDocuments",
  fontSize: "fontSize",
  composerGlow: "composerGlow",
  startupAnimation: "startupAnimation",
  transcriptMode: "transcriptMode",
  showCost: "showCost",
  swipeGestures: "swipeGestures",
  helpGuides: "helpGuides",
  replySuggestions: "replySuggestions",
  replySuggestionStyle: "replySuggestionStyle",
  modelFavorites: "sync.favoriteModels",
  octavoInModelMenu: "octavoInModelMenu.title",
  defaultSessionModel: "groups.defaultModel",
  utilityModel: "utilityModel",
  approvalModel: "approvalModel",
  promptRewriteModel: "promptRewriteModel",
  liveTranslationModel: "liveTranslationModel",
  imageModel: "imageModel",
  videoModel: "videoModel",
  autoApproval: "autoApprovalStrategy",
  modelThinkingLevels: "sync.thinkingLevels",
  contextCompactionStrategy: "contextCompactionStrategy",
  contextCompactionRoute: "contextCompactionRoute",
  memoryEnabled: "memory.title",
  "profile.nickname": "userProfileAddressLabel",
  "profile.pronouns": "userProfileAddressLabel",
  "profile.customPronouns": "userProfileAddressLabel",
  "profile.personalDetails": "userProfileDetailsLabel",
  "profile.customInstructions": "userProfileInstructionsLabel",
  "profile.communicationStyle": "userProfileStyleLabel",
  "profile.technicalBackground": "userProfileTechLabel",
  "profile.workStyle": "userProfileWorkStyleLabel",
  "profile.monetMode": "monetFont",
  "profile.interactiveAnswersEnabled": "interactiveAnswers",
  "profile.interimAnswersEnabled": "interimAnswers",
};

/** The message key of a setting's name, or undefined for an unknown id. */
export function syncedSettingLabel(id: string): string | undefined {
  if (id.startsWith(TOOL_GROUP_ID_PREFIX)) {
    const group = id.slice(TOOL_GROUP_ID_PREFIX.length);
    return (SYNCED_TOOL_GROUPS as readonly string[]).includes(group)
      ? `preferences.toolGroups.${group}.title`
      : undefined;
  }
  return LABELS[id] ? `preferences.${LABELS[id]}` : undefined;
}

export const SYNCED_SETTING_IDS: readonly string[] = [
  ...Object.keys(SYNCED_PREFERENCES),
  ...SYNCED_AGENT_SETTINGS,
  ...SYNCED_PROFILE_FIELDS.map((field) => `${PROFILE_ID_PREFIX}${field}`),
  ...SYNCED_TOOL_GROUPS.map((group) => `${TOOL_GROUP_ID_PREFIX}${group}`),
];

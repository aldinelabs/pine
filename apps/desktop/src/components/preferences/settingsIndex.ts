import { PINE_TOOL_GROUP_IDS } from "@/shared/toolGroups";

export type PreferenceSection =
  | "general"
  | "appearance"
  | "models"
  | "agent"
  | "personalization"
  | "projects"
  | "octavo"
  | "sync"
  | "remote"
  | "users"
  | "about";

/**
 * The groups of each section, top to bottom, by the message keys of their
 * headings as the section shows them. The menu lists them under it.
 */
export const SETTINGS_OUTLINE: Partial<
  Record<PreferenceSection, readonly string[]>
> = {
  general: [
    "preferences.groups.language",
    "preferences.groups.notifications",
    "preferences.groups.system",
  ],
  appearance: ["preferences.groups.theme", "preferences.groups.reading"],
  models: [
    "preferences.groups.defaultModel",
    "preferences.groups.modelCatalog",
    "preferences.piProviders.group",
    "preferences.groups.modelRoles",
  ],
  agent: ["preferences.groups.harness", "preferences.groups.tools"],
  remote: [
    "preferences.relayRemote.title",
    "preferences.remoteControl.browserAccess",
    "preferences.wechatRemote.title",
  ],
  sync: ["preferences.sync.cloud", "preferences.sync.private"],
  about: [
    "preferences.about.links",
    "preferences.about.license",
    "preferences.about.openSource",
  ],
};

/** One setting the search box finds, by the copy the dialog shows for it. */
export interface SettingsIndexEntry {
  section: PreferenceSection;
  /** Message key of its title, which also locates it in its section. */
  title: string;
  /** Message keys of further text to match, such as its description. */
  text?: readonly string[];
}

const entry = (
  section: PreferenceSection,
  title: string,
  ...text: string[]
): SettingsIndexEntry => ({
  section,
  title: `preferences.${title}`,
  text: text.map((key) => `preferences.${key}`),
});

/**
 * Every setting that is always in its section where the platform offers it.
 * Add new settings here, or the search box does not find them.
 */
export const SETTINGS_INDEX: readonly SettingsIndexEntry[] = [
  entry("general", "language"),
  entry("general", "currency", "currencyDescription"),
  entry("general", "showCost", "showCostDescription"),
  entry("general", "swipeGestures", "swipeGesturesDescription"),
  entry("general", "helpGuides", "helpGuidesDescription"),
  entry("general", "setupAssistant", "setupAssistantDescription"),
  entry("general", "completionSignal", "completionSignalNotificationSound"),
  entry(
    "general",
    "attentionNotifications",
    "attentionNotificationsDescription",
  ),
  entry("general", "quickComposer", "quickComposerDescription"),
  entry(
    "general",
    "quickComposerCapture.title",
    "quickComposerCapture.description",
  ),
  entry("general", "dictationDevice.title", "dictationDevice.description"),
  entry("general", "runInBackground"),
  entry(
    "general",
    "keepAwakeWhileWorking.title",
    "keepAwakeWhileWorking.description",
  ),
  entry(
    "general",
    "networkProxy.title",
    "networkProxy.dialogTitle",
    "networkProxy.modeSystem",
  ),
  entry("general", "diagnosticLogging", "diagnosticLoggingDescription"),

  entry("octavo", "octavoInModelMenu.title", "octavoInModelMenu.description"),
  entry("octavo", "connectionReports.title", "connectionReports.description"),

  entry("appearance", "appearance", "themeSystem", "themeLight", "themeDark"),
  entry("appearance", "fontSize", "fontSizeDescription"),
  entry("appearance", "defaultColorTheme", "defaultColorThemeDescription"),
  entry("appearance", "composerGlow", "composerGlowDescription"),
  entry("appearance", "startupAnimation", "startupAnimationDescription"),
  entry("appearance", "sidebarVibrancy", "sidebarVibrancyDescription"),
  entry("appearance", "monetFont", "monetFontDescription"),
  entry("appearance", "transcriptMode", "transcriptModeDescription"),
  entry("appearance", "invertDocuments", "invertDocumentsDescription"),

  entry("personalization", "userProfileAddressLabel"),
  entry("personalization", "userProfileStyleLabel"),
  entry("personalization", "userProfileTechLabel"),
  entry("personalization", "userProfileWorkStyleLabel"),
  entry(
    "personalization",
    "userProfileDetailsLabel",
    "userProfileDetailsDescription",
  ),
  entry(
    "personalization",
    "userProfileInstructionsLabel",
    "userProfileInstructionsDescription",
  ),

  entry("models", "groups.defaultModel", "defaultModelUnsetDescription"),
  entry("models", "modelCatalogRefresh", "modelCatalogRefreshDescription"),
  entry("models", "piProviders.title", "piProviders.description"),
  entry("models", "utilityModel"),
  entry("models", "approvalModel"),
  entry("models", "promptRewriteModel"),
  entry("models", "liveTranslationModel"),
  entry("models", "imageModel"),
  entry("models", "videoModel"),
  entry("models", "decisionsModel"),

  entry("agent", "interactiveAnswers", "interactiveAnswersDescription"),
  entry("agent", "interimAnswers", "interimAnswersDescription"),
  entry("agent", "replySuggestions", "replySuggestionsDescription"),
  entry("agent", "replySuggestionStyle", "replySuggestionStyleDescription"),
  entry("agent", "memory.title", "memory.description"),
  entry("agent", "approximateLocation", "approximateLocationDescription"),
  entry("agent", "autoApprovalStrategy", "autoApprovalHelp"),
  entry(
    "agent",
    "contextCompactionStrategy",
    "contextCompactionStrategyDescription",
  ),
  entry("agent", "contextCompactionRoute", "contextCompactionRouteDescription"),
  ...PINE_TOOL_GROUP_IDS.map((id) =>
    entry("agent", `toolGroups.${id}.title`, `toolGroups.${id}.description`),
  ),

  entry("sync", "sync.settings", "sync.settingsDescription"),
  entry("sync", "sync.cloud", "sync.cloudDescription", "sync.usage"),
  entry("sync", "sync.private", "sync.privateOff", "sync.recoveryCode"),

  entry("remote", "remoteKeepAwake.title", "remoteKeepAwake.description"),
  entry("remote", "relayRemote.title", "relayRemote.description"),
  entry(
    "remote",
    "remoteControl.browserAccess",
    "remoteControl.browserAccessDescription",
  ),
  entry("remote", "wechatRemote.title", "wechatRemote.description"),
];

const normalize = (text: string) => text.toLocaleLowerCase().normalize("NFKC");

/**
 * The entries whose text holds every word of `query`, those with a word in
 * their title first.
 */
export function searchSettings<Entry extends { title: string; text: string }>(
  entries: readonly Entry[],
  query: string,
): Entry[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const inTitle: Entry[] = [];
  const inText: Entry[] = [];
  for (const candidate of entries) {
    const title = normalize(candidate.title);
    const all = `${title} ${normalize(candidate.text)}`;
    if (!words.every((word) => all.includes(word))) continue;
    (words.some((word) => title.includes(word)) ? inTitle : inText).push(
      candidate,
    );
  }
  return [...inTitle, ...inText];
}

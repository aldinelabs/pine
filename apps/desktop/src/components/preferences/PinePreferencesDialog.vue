<script setup lang="ts">
import ProviderIcon from "@/components/models/ProviderIcon.vue";
import OctavoInUseIcon from "@/components/preferences/OctavoInUseIcon.vue";
import { useModelNotices } from "@/composables/useModelNotices";
import { isDesktopClient } from "@/lib/clientRuntime";
import { PHONE_FULLSCREEN_DIALOG } from "@/lib/dialogLayout";
import { useDialogPages } from "@/composables/useDialogPages";
import { useOctavoReferrals } from "@/composables/useOctavoReferrals";
import { useOutlineSpy } from "@/composables/useOutlineSpy";
import { usePhoneLayout } from "@/composables/usePhoneLayout";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { handleError } from "@/app/errors/errorHandler";
import {
  ChevronLeftIcon,
  BotIcon,
  FolderKanbanIcon,
  CloudIcon,
  InfoIcon,
  MonitorSmartphoneIcon,
  SettingsIcon,
  PaletteIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  UserRoundIcon,
  UsersRoundIcon,
  XIcon,
  ArrowLeftRightIcon,
  CpuIcon,
  KeyRoundIcon,
  RefreshCwIcon,
  RocketIcon,
  RotateCcwIcon,
} from "@lucide/vue";
import { storeToRefs } from "pinia";
import type { Component } from "vue";
import {
  computed,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  useTemplateRef,
  watch,
} from "vue";
import { I18nT, useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import {
  APP_LOCALES,
  APP_LOCALE_NAMES,
  isAppLocale,
  persistAppLocale,
} from "@/app/i18n";
import RelayRemoteSettings from "./RelayRemoteSettings.vue";
import DesktopSwitchSetting from "./DesktopSwitchSetting.vue";
import RemoteKeepAwakeSettings from "./RemoteKeepAwakeSettings.vue";
import RemoteControlSettings from "./RemoteControlSettings.vue";
import WeChatRemoteSettings from "./WeChatRemoteSettings.vue";
import SettingsSection from "./SettingsSection.vue";
import UserProfileAddressField from "./UserProfileAddressField.vue";
import FontSizeSlider from "./FontSizeSlider.vue";
import SettingsMenu, { type SettingsMenuItem } from "./SettingsMenu.vue";
import {
  searchSettings,
  SETTINGS_INDEX,
  SETTINGS_OUTLINE,
  type PreferenceSection,
} from "./settingsIndex";
import AutoApprovalSettings from "./AutoApprovalSettings.vue";
import AutomaticModelBadge from "./AutomaticModelBadge.vue";
import DecisionsModelSettings from "./DecisionsModelSettings.vue";
import DictationDeviceSetting from "./DictationDeviceSetting.vue";
import MemoryEnabledSetting from "./MemoryEnabledSetting.vue";
import NetworkProxySettings from "./NetworkProxySettings.vue";
import SettingsLink from "./SettingsLink.vue";
import ToolGroupSettings from "./ToolGroupSettings.vue";
import OctavoSettings from "./OctavoSettings.vue";
import SyncSettings from "@/components/sync/SyncSettings.vue";
import PiProvidersSettings from "./PiProvidersSettings.vue";
import AboutSettings from "./about/AboutSettings.vue";
import ProjectManagementSettings from "./ProjectManagementSettings.vue";
import UsersSettings from "./UsersSettings.vue";
import ModelPickerDialog from "@/components/models/ModelPickerDialog.vue";
import HelpHint from "@/components/help/HelpHint.vue";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  WEB_PROVIDER_IDS,
  WEB_PROVIDERS,
  WEB_SERVICE_IDS,
  type WebServiceId,
  type WebServiceStatus,
} from "@/shared/webService";
import ModifierShortcut from "@/components/window/ModifierShortcut.vue";
import { useCurrencyStore } from "@/stores/currency";
import { canDictateIn } from "@/shared/dictation";
import { useDictationStore } from "@/stores/dictation";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { useOnboardingStore } from "@/stores/onboarding";
import type {
  PineAutomaticSelection,
  PineModelDescriptor,
} from "@/shared/models";
import { OCTAVO_PROVIDER_NAME } from "@/shared/octavo";
import { useModelsStore } from "@/stores/models";
import { useFirstUseHintsStore } from "@/stores/firstUseHints";
import { useUserProfileStore } from "@/stores/userProfile";
import {
  isProjectColorTheme,
  isThemePreference,
  useAppearanceStore,
} from "@/stores/appearance";
import type { FontSize } from "@/lib/fontScale";
import { PROJECT_COLOR_THEME_OPTIONS } from "@/lib/projectColorThemes";
import {
  DEFAULT_ATTENTION_NOTIFICATIONS_ENABLED,
  DEFAULT_COMPLETION_SIGNAL_MODE,
  isPineCompletionSignalMode,
  type PineCompletionSignalMode,
  DEFAULT_CONTEXT_COMPACTION_ROUTE,
  DEFAULT_CONTEXT_COMPACTION_STRATEGY,
  isPineContextCompactionRoute,
  isPineContextCompactionStrategy,
  type PineContextCompactionRoute,
  type PineContextCompactionStrategy,
} from "@/shared/preferences";
import {
  DEFAULT_RUN_IN_BACKGROUND,
  supportsBackgroundMode,
} from "@/shared/background";
import { DEFAULT_QUICK_COMPOSER_ENABLED } from "@/shared/quickComposer";
import { DEFAULT_APPROXIMATE_LOCATION_ENABLED } from "@/shared/approximateLocation";
import {
  createDefaultPineUserProfile,
  isPineCommunicationStyle,
  isPineTechnicalBackground,
  isPineWorkStyle,
  normalizePineUserProfile,
  type PineUserProfile,
} from "@/shared/userProfile";

const { locale, t } = useI18n();
const isDesktop = isDesktopClient();
const supportsRemoteControl =
  isDesktop && typeof window.pine?.getWebServer === "function";
const hasPiProviders =
  isDesktop && typeof window.pine?.getPiProviders === "function";
const hasDesktopSwitches =
  isDesktop && window.pine?.desktopSwitches !== undefined;
// Only macOS has the native helper that captures the app in front.
const hasQuickComposerCapture =
  hasDesktopSwitches && window.pine?.platform === "darwin";
const hasRemoteKeepAwake =
  isDesktop && typeof window.pine?.getRemoteKeepAwake === "function";
const hasRelayRemote =
  isDesktop && typeof window.pine?.getRemoteControl === "function";
const hasWeChatRemote =
  isDesktop && typeof window.pine?.getWeChatRemote === "function";
// Users share one computer, so only the desktop app manages them.
const hasUsers = isDesktop && window.pine?.users !== undefined;
const appearanceStore = useAppearanceStore();
const firstUseHints = useFirstUseHintsStore();
const onboarding = useOnboardingStore();
const modelsStore = useModelsStore();
const accountStore = useAldineAccountStore();
const syncStore = useAccountSyncStore();
onMounted(() => void accountStore.connect());
onMounted(() => void syncStore.connect());
const userProfileStore = useUserProfileStore();
const currencyStore = useCurrencyStore();
void currencyStore.load();
const dictationStore = useDictationStore();
void dictationStore.load();
const { supportsSidebarVibrancy, themePreference, pineColorTheme } =
  storeToRefs(appearanceStore);
const {
  imageProviderConfigured,
  imageSelectedModel,
  videoProviderConfigured,
  videoSelectedModel,
  defaultSelectedModel,
  utilitySelectedModel,
  approvalSelectedModel,
  promptRewriteSelectedModel,
  liveTranslationSelectedModel,
} = storeToRefs(modelsStore);
const isOpen = ref(false);
const activeSection = ref<PreferenceSection>("general");
// The section an `open` call asks for; plain opens start at General.
let requestedSection: PreferenceSection | null = null;
// A phone shows the section list and one section at a time.
const isPhone = usePhoneLayout();
const isSectionShown = ref(false);
const showPage = useDialogPages();
const isDefaultModelPickerOpen = ref(false);
const isClearingDefaultModel = ref(false);
const isUtilityModelPickerOpen = ref(false);
const isApprovalModelPickerOpen = ref(false);
const isPromptRewriteModelPickerOpen = ref(false);
const isLiveTranslationModelPickerOpen = ref(false);
const emit = defineEmits<{ manageMemory: [] }>();
const isImageModelPickerOpen = ref(false);
const isVideoModelPickerOpen = ref(false);
type ModelPickerView = "models" | "providers";
const imageModelPickerView = ref<ModelPickerView>("models");
const videoModelPickerView = ref<ModelPickerView>("models");

/** A description's "Manage providers and models" link opens the provider list. */
function openImageModelPicker(view: ModelPickerView): void {
  imageModelPickerView.value = view;
  isImageModelPickerOpen.value = true;
}

function openVideoModelPicker(view: ModelPickerView): void {
  videoModelPickerView.value = view;
  isVideoModelPickerOpen.value = true;
}
const webService = ref<WebServiceStatus>({
  provider: "parallel",
  configured: { parallel: false, tinyfish: false },
});
const isWebServiceDialogOpen = ref(false);
/** The dialog's own choice; nothing changes until it is saved. */
const webProvider = ref<WebServiceId>("parallel");
const webApiKey = ref("");
const isSavingWebService = ref(false);
/** What searches run through now; a choice comes before the account. */
const activeWebService = computed<WebServiceId | undefined>(() => {
  const { provider, configured } = webService.value;
  if (provider !== "octavo" && configured[provider]) return provider;
  return accountStore.isSignedIn ? "octavo" : undefined;
});
const webServiceIds = computed(() =>
  accountStore.isAvailable ? WEB_SERVICE_IDS : WEB_PROVIDER_IDS,
);
const webServiceName = (id: WebServiceId) =>
  id === "octavo" ? OCTAVO_PROVIDER_NAME : WEB_PROVIDERS[id].name;
const webServiceStatusText = computed(() => {
  if (activeWebService.value)
    return t("preferences.toolGroups.web.using", {
      service: webServiceName(activeWebService.value),
    });
  return webService.value.provider === "octavo" && accountStore.isAvailable
    ? t("preferences.webService.signInForOctavo")
    : t("preferences.toolGroups.web.keyMissing");
});
const isRefreshingModelCatalog = ref(false);
const profileDraft = reactive<PineUserProfile>(createDefaultPineUserProfile());
const isHydratingProfile = ref(false);
const hasHydratedProfile = ref(false);
const contextCompactionStrategy = ref<PineContextCompactionStrategy>(
  DEFAULT_CONTEXT_COMPACTION_STRATEGY,
);
const isSavingContextCompactionStrategy = ref(false);
const contextCompactionRoute = ref<PineContextCompactionRoute>(
  DEFAULT_CONTEXT_COMPACTION_ROUTE,
);
const isSavingContextCompactionRoute = ref(false);
const runInBackground = ref(DEFAULT_RUN_IN_BACKGROUND);
const isLoadingRunInBackground = ref(true);
const isSavingRunInBackground = ref(false);
const supportsRunInBackground = computed(
  () =>
    isDesktop &&
    supportsBackgroundMode(window.pine?.platform ?? "") &&
    typeof window.pine?.setRunInBackground === "function",
);
const runInBackgroundDescriptionKey = computed(() =>
  window.pine?.platform === "darwin"
    ? "preferences.runInBackgroundDescriptionMac"
    : "preferences.runInBackgroundDescriptionWindows",
);
const quickComposerEnabled = ref(DEFAULT_QUICK_COMPOSER_ENABLED);
const isLoadingQuickComposer = ref(true);
const isSavingQuickComposer = ref(false);
const approximateLocationEnabled = ref(DEFAULT_APPROXIMATE_LOCATION_ENABLED);
const isLoadingApproximateLocation = ref(true);
const isSavingApproximateLocation = ref(false);
const quickComposerShortcut = computed(() =>
  window.pine?.platform === "darwin" ? "⌘;" : "Ctrl+;",
);
const completionSignalMode = ref<PineCompletionSignalMode>(
  DEFAULT_COMPLETION_SIGNAL_MODE,
);
const isLoadingCompletionSignal = ref(true);
const isSavingCompletionSignal = ref(false);
const attentionNotificationsEnabled = ref(
  DEFAULT_ATTENTION_NOTIFICATIONS_ENABLED,
);
const isLoadingAttentionNotifications = ref(true);
const isSavingAttentionNotifications = ref(false);
const diagnosticLoggingEnabled = ref(false);
const isLoadingDiagnosticLogging = ref(true);
const isSavingDiagnosticLogging = ref(false);
const selectedPineColorThemeOption = computed(() =>
  PROJECT_COLOR_THEME_OPTIONS.find(
    (option) => option.value === pineColorTheme.value,
  ),
);
const PROFILE_AUTOSAVE_DELAY_MS = 500;
let profileSaveTimer: ReturnType<typeof setTimeout> | undefined;
let profileSaveQueue: Promise<void> = Promise.resolve();
const canSaveWebService = computed(
  () =>
    !isSavingWebService.value &&
    (webProvider.value === "octavo"
      ? accountStore.isSignedIn
      : webApiKey.value.trim().length > 0 ||
        webService.value.configured[webProvider.value]),
);
const COMMUNICATION_STYLE_DESCRIPTION_KEYS = {
  "calm-professional": "preferences.userProfileStyleCalmDescription",
  neutral: "preferences.userProfileStyleNeutralDescription",
  "warm-friendly": "preferences.userProfileStyleWarmDescription",
} as const;
const communicationStyleDescription = computed(() =>
  t(COMMUNICATION_STYLE_DESCRIPTION_KEYS[profileDraft.communicationStyle]),
);
const technicalBackgroundDescription = computed(() =>
  t(
    profileDraft.technicalBackground === "general-user"
      ? "preferences.userProfileTechGeneralDescription"
      : "preferences.userProfileTechProfessionalDescription",
  ),
);
const workStyleDescription = computed(() =>
  t(
    profileDraft.workStyle === "collaborate"
      ? "preferences.userProfileWorkStyleCollaborateDescription"
      : "preferences.userProfileWorkStyleTakeoverDescription",
  ),
);
const isProfileDirty = computed(
  () =>
    !userProfilesEqual(
      normalizePineUserProfile(profileDraft),
      normalizePineUserProfile(userProfileStore.profile),
    ),
);

/** A server has no accounts, and without an old key nothing is left to show. */
const hasOctavo = computed(
  () =>
    accountStore.status?.state !== "unavailable" ||
    modelsStore.hasRetiredOctavoKey,
);
watch(hasOctavo, (shown) => {
  if (!shown && activeSection.value === "octavo")
    activeSection.value = "general";
});

watch(
  () => syncStore.isAvailable,
  (shown) => {
    if (!shown && activeSection.value === "sync")
      activeSection.value = "general";
  },
);
/** Settings from another device: show those, and not what was read before. */
watch(
  () => syncStore.appliedRevision,
  () => {
    if (!isOpen.value) return;
    void loadUserProfile();
    void loadContextCompactionStrategy();
    void loadContextCompactionRoute();
  },
);

/** Aldine's logo, in the text colour like the other icons. */
const AldineIcon = () => h(ProviderIcon, { providerId: "octavo", mono: true });

const sections = computed<
  { icon: Component; id: PreferenceSection; label: string }[]
>(() => [
  {
    icon: SlidersHorizontalIcon,
    id: "general",
    label: t("preferences.sections.general"),
  },
  {
    icon: PaletteIcon,
    id: "appearance",
    label: t("preferences.sections.appearance"),
  },
  {
    icon: SparklesIcon,
    id: "models",
    label: t("preferences.sections.models"),
  },
  {
    icon: BotIcon,
    id: "agent",
    label: t("preferences.sections.agent"),
  },
  {
    icon: UserRoundIcon,
    id: "personalization",
    label: t("preferences.sections.personalization"),
  },
  {
    icon: FolderKanbanIcon,
    id: "projects",
    label: t("preferences.sections.projects"),
  },
  ...(hasOctavo.value
    ? [
        {
          icon: AldineIcon,
          id: "octavo" as const,
          label: t("preferences.sections.octavo"),
        },
      ]
    : []),
  ...(syncStore.isAvailable
    ? [
        {
          icon: CloudIcon,
          id: "sync" as const,
          label: t("preferences.sections.sync"),
        },
      ]
    : []),
  // Only the desktop window can host browser access.
  ...(supportsRemoteControl
    ? [
        {
          icon: MonitorSmartphoneIcon,
          id: "remote" as const,
          label: t("preferences.sections.remote"),
        },
      ]
    : []),
  ...(hasUsers
    ? [
        {
          icon: UsersRoundIcon,
          id: "users" as const,
          label: t("preferences.sections.users"),
        },
      ]
    : []),
  {
    icon: InfoIcon,
    id: "about",
    label: t("preferences.sections.about"),
  },
]);

/** Groups whose heading is too long for the menu. */
const MENU_LABELS: Record<string, string> = {
  "preferences.piProviders.group": "preferences.piProviders.groupInMenu",
};

/** The sections, with the groups of each below it. */
const menuItems = computed<SettingsMenuItem<PreferenceSection>[]>(() =>
  sections.value.map(({ id, label, icon }) => ({
    value: id,
    label,
    icon,
    // A phone opens one section at a time from a plain list.
    children: isPhone.value
      ? []
      : outlineOf(id).map((group) => ({
          value: group,
          label: t(
            MENU_LABELS[group] ?? group.split("#")[0],
            SEARCH_PARAMETERS,
          ),
        })),
  })),
);

const modelNotices = useModelNotices();
/** Without a model of its own, the work goes to the title model. */
function followedBy(
  own: PineModelDescriptor | undefined,
  selection: PineAutomaticSelection | undefined,
): PineAutomaticSelection["automatic"] | "title" {
  if (own) return selection?.automatic;
  return utilitySelectedModel.value ? "title" : undefined;
}

const imageModelSummary = computed(() =>
  imageSelectedModel.value?.usesSubscription
    ? t("preferences.imageModelChatGpt")
    : [
        imageSelectedModel.value?.name ?? t("preferences.noImageModelSelected"),
        ...modelNotices(imageSelectedModel.value),
      ].join(" · "),
);
const videoModelSummary = computed(() =>
  [
    videoSelectedModel.value?.name ?? t("preferences.noVideoModelSelected"),
    ...modelNotices(videoSelectedModel.value),
  ].join(" · "),
);

watch(isOpen, (open) => {
  if (!open) {
    useOctavoOfferStore().shown = null;
    void flushUserProfileSave();
    return;
  }
  outline.reset();
  void openAt(requestedSection);
  requestedSection = null;
  searchQuery.value = "";
  void modelsStore.load();
  void loadUserProfile();
  void loadWebServiceStatus();
  void loadContextCompactionStrategy();
  void loadContextCompactionRoute();
  void loadCompletionSignal();
  void loadAttentionNotifications();
  void loadQuickComposer();
  void loadRunInBackground();
  void loadApproximateLocation();
  void loadDiagnosticLogging();
});

watch(
  profileDraft,
  () => {
    if (!hasHydratedProfile.value || isHydratingProfile.value) return;
    if (!isProfileDirty.value) return;
    scheduleUserProfileSave();
  },
  { deep: true, flush: "sync" },
);

onBeforeUnmount(() => {
  if (profileSaveTimer) {
    clearTimeout(profileSaveTimer);
    profileSaveTimer = undefined;
    void enqueueUserProfileSave();
  }
});

onMounted(() => {
  void loadUserProfile();
  void loadWebServiceStatus();
  void loadContextCompactionStrategy();
  void loadContextCompactionRoute();
  void loadCompletionSignal();
  void loadAttentionNotifications();
  void loadQuickComposer();
  void loadRunInBackground();
  void loadApproximateLocation();
  void loadDiagnosticLogging();
});

/** The first-run setup saves here too; a closed dialog keeps no old copy. */
watch(
  () => userProfileStore.profile,
  (profile, previous) => {
    if (isOpen.value || !hasHydratedProfile.value) return;
    const isUntouched = userProfilesEqual(
      normalizePineUserProfile({ ...profileDraft }),
      normalizePineUserProfile(previous),
    );
    if (!isUntouched) return;
    isHydratingProfile.value = true;
    Object.assign(profileDraft, profile);
    isHydratingProfile.value = false;
  },
);

function userProfilesEqual(a: PineUserProfile, b: PineUserProfile): boolean {
  return (
    a.communicationStyle === b.communicationStyle &&
    a.monetMode === b.monetMode &&
    a.customInstructions === b.customInstructions &&
    a.nickname === b.nickname &&
    a.personalDetails === b.personalDetails &&
    a.pronouns === b.pronouns &&
    a.customPronouns === b.customPronouns &&
    a.technicalBackground === b.technicalBackground &&
    a.interactiveAnswersEnabled === b.interactiveAnswersEnabled &&
    a.interimAnswersEnabled === b.interimAnswersEnabled &&
    a.workStyle === b.workStyle
  );
}

async function loadUserProfile(): Promise<void> {
  try {
    await userProfileStore.load();
    if (!hasHydratedProfile.value || !isProfileDirty.value) {
      isHydratingProfile.value = true;
      Object.assign(profileDraft, userProfileStore.profile);
      isHydratingProfile.value = false;
      hasHydratedProfile.value = true;
    }
  } catch (error) {
    handleError(error, {
      id: "user-profile.load",
      title: t("errors.userProfile.title"),
      description: t("errors.userProfile.description"),
    });
  }
}

function scheduleUserProfileSave(): void {
  if (profileSaveTimer) clearTimeout(profileSaveTimer);
  profileSaveTimer = setTimeout(() => {
    profileSaveTimer = undefined;
    void enqueueUserProfileSave();
  }, PROFILE_AUTOSAVE_DELAY_MS);
}

function enqueueUserProfileSave(): Promise<void> {
  const snapshot = normalizePineUserProfile({ ...profileDraft });
  const operation = profileSaveQueue
    .catch(() => {})
    .then(async () => {
      const savedProfile = normalizePineUserProfile(userProfileStore.profile);
      if (userProfilesEqual(snapshot, savedProfile)) {
        if (
          userProfilesEqual(
            snapshot,
            normalizePineUserProfile({ ...profileDraft }),
          )
        ) {
          isHydratingProfile.value = true;
          Object.assign(profileDraft, snapshot);
          isHydratingProfile.value = false;
        }
        return;
      }

      await userProfileStore.save(snapshot);
      if (
        userProfilesEqual(
          snapshot,
          normalizePineUserProfile({ ...profileDraft }),
        )
      ) {
        isHydratingProfile.value = true;
        Object.assign(profileDraft, snapshot);
        isHydratingProfile.value = false;
      }
    })
    .catch((error: unknown) => {
      handleError(error, {
        id: "user-profile.save",
        title: t("errors.userProfile.title"),
        description: t("errors.userProfile.description"),
      });
    });
  profileSaveQueue = operation;
  return operation;
}

function flushUserProfileSave(): Promise<void> {
  if (profileSaveTimer) {
    clearTimeout(profileSaveTimer);
    profileSaveTimer = undefined;
  }
  if (!hasHydratedProfile.value) return profileSaveQueue;
  return enqueueUserProfileSave();
}

async function clearDefaultModel(): Promise<void> {
  if (isClearingDefaultModel.value) return;
  isClearingDefaultModel.value = true;
  try {
    await modelsStore.selectDefaultModel(null);
  } catch (error) {
    handleError(error, {
      id: "preferences.default-model",
      title: t("errors.defaultModel.title"),
      description: t("errors.defaultModel.description"),
    });
  } finally {
    isClearingDefaultModel.value = false;
  }
}

async function refreshModelCatalog(): Promise<void> {
  if (isRefreshingModelCatalog.value) return;
  isRefreshingModelCatalog.value = true;
  try {
    modelsStore.catalog = await window.pine.refreshModelCatalog();
    toast.success(t("preferences.modelCatalogRefreshed"));
  } catch (error) {
    handleError(error, {
      id: "model-catalog.refresh",
      title: t("errors.modelCatalogRefresh.title"),
      description: t("errors.modelCatalogRefresh.description"),
    });
  } finally {
    isRefreshingModelCatalog.value = false;
  }
}

function updateCommunicationStyle(value: unknown): void {
  if (typeof value === "string" && isPineCommunicationStyle(value)) {
    profileDraft.communicationStyle = value;
  }
}

function updateTechnicalBackground(value: unknown): void {
  if (typeof value === "string" && isPineTechnicalBackground(value)) {
    profileDraft.technicalBackground = value;
  }
}

function updateWorkStyle(value: unknown): void {
  if (isPineWorkStyle(value)) {
    profileDraft.workStyle = value;
  }
}

async function loadContextCompactionStrategy(): Promise<void> {
  if (typeof window.pine?.getContextCompactionStrategy !== "function") return;
  try {
    contextCompactionStrategy.value =
      await window.pine.getContextCompactionStrategy();
  } catch (error) {
    handleError(error, {
      id: "context-compaction-strategy-load",
      title: t("errors.contextCompactionStrategy.title"),
      description: t("errors.contextCompactionStrategy.description"),
    });
  }
}

async function loadContextCompactionRoute(): Promise<void> {
  if (typeof window.pine?.getContextCompactionRoute !== "function") return;
  try {
    contextCompactionRoute.value =
      await window.pine.getContextCompactionRoute();
  } catch (error) {
    handleError(error, {
      id: "context-compaction-route-load",
      title: t("errors.contextCompactionRoute.title"),
      description: t("errors.contextCompactionRoute.description"),
    });
  }
}

async function loadRunInBackground(): Promise<void> {
  if (isSavingRunInBackground.value) return;
  isLoadingRunInBackground.value = true;
  try {
    if (typeof window.pine?.getRunInBackground !== "function") return;
    runInBackground.value = await window.pine.getRunInBackground();
  } catch (error) {
    handleError(error, {
      id: "preferences.runInBackground.load",
      title: t("errors.runInBackground.title"),
      description: t("errors.runInBackground.description"),
    });
  } finally {
    isLoadingRunInBackground.value = false;
  }
}

async function updateRunInBackground(enabled: boolean): Promise<void> {
  if (
    isLoadingRunInBackground.value ||
    isSavingRunInBackground.value ||
    enabled === runInBackground.value ||
    typeof window.pine?.setRunInBackground !== "function"
  )
    return;
  const previous = runInBackground.value;
  runInBackground.value = enabled;
  isSavingRunInBackground.value = true;
  try {
    runInBackground.value = await window.pine.setRunInBackground(enabled);
  } catch (error) {
    runInBackground.value = previous;
    handleError(error, {
      id: "preferences.runInBackground.save",
      title: t("errors.runInBackground.title"),
      description: t("errors.runInBackground.description"),
    });
  } finally {
    isSavingRunInBackground.value = false;
  }
}

async function loadQuickComposer(): Promise<void> {
  if (isSavingQuickComposer.value) return;
  isLoadingQuickComposer.value = true;
  try {
    if (typeof window.pine?.getQuickComposer !== "function") return;
    quickComposerEnabled.value = await window.pine.getQuickComposer();
  } catch (error) {
    handleError(error, {
      id: "preferences.quickComposer.load",
      title: t("errors.quickComposer.title"),
      description: t("errors.quickComposer.description"),
    });
  } finally {
    isLoadingQuickComposer.value = false;
  }
}

async function loadApproximateLocation(): Promise<void> {
  if (isSavingApproximateLocation.value) return;
  isLoadingApproximateLocation.value = true;
  try {
    if (typeof window.pine?.getApproximateLocation !== "function") return;
    approximateLocationEnabled.value =
      await window.pine.getApproximateLocation();
  } catch (error) {
    handleError(error, {
      id: "preferences.approximateLocation.load",
      title: t("errors.approximateLocation.title"),
      description: t("errors.approximateLocation.description"),
    });
  } finally {
    isLoadingApproximateLocation.value = false;
  }
}

async function updateApproximateLocation(enabled: boolean): Promise<void> {
  if (
    isLoadingApproximateLocation.value ||
    isSavingApproximateLocation.value ||
    enabled === approximateLocationEnabled.value
  )
    return;
  const previous = approximateLocationEnabled.value;
  approximateLocationEnabled.value = enabled;
  isSavingApproximateLocation.value = true;
  try {
    const result = await window.pine.setApproximateLocation({ enabled });
    approximateLocationEnabled.value = result.enabled;
  } catch (error) {
    approximateLocationEnabled.value = previous;
    handleError(error, {
      id: "preferences.approximateLocation.save",
      title: t("errors.approximateLocation.title"),
      description: t("errors.approximateLocation.description"),
    });
  } finally {
    isSavingApproximateLocation.value = false;
  }
}

async function updateQuickComposer(enabled: boolean): Promise<void> {
  if (
    isLoadingQuickComposer.value ||
    isSavingQuickComposer.value ||
    enabled === quickComposerEnabled.value
  )
    return;
  const previous = quickComposerEnabled.value;
  quickComposerEnabled.value = enabled;
  isSavingQuickComposer.value = true;
  try {
    const result = await window.pine.setQuickComposer({ enabled });
    quickComposerEnabled.value = result.enabled;
    if (!result.registered)
      toast.error(t("errors.quickComposerShortcutTaken.title"), {
        description: t("errors.quickComposerShortcutTaken.description", {
          shortcut: quickComposerShortcut.value,
        }),
      });
  } catch (error) {
    quickComposerEnabled.value = previous;
    handleError(error, {
      id: "preferences.quickComposer.save",
      title: t("errors.quickComposer.title"),
      description: t("errors.quickComposer.description"),
    });
  } finally {
    isSavingQuickComposer.value = false;
  }
}

async function loadCompletionSignal(): Promise<void> {
  if (isSavingCompletionSignal.value) return;
  isLoadingCompletionSignal.value = true;
  try {
    if (typeof window.pine?.getCompletionSignal !== "function") return;
    completionSignalMode.value = await window.pine.getCompletionSignal();
  } catch (error) {
    handleError(error, {
      id: "completion-signal-load",
      title: t("errors.completionSignal.title"),
      description: t("errors.completionSignal.description"),
    });
  } finally {
    isLoadingCompletionSignal.value = false;
  }
}

async function updateCompletionSignal(value: unknown): Promise<void> {
  if (!isPineCompletionSignalMode(value)) return;
  if (
    isLoadingCompletionSignal.value ||
    isSavingCompletionSignal.value ||
    value === completionSignalMode.value
  )
    return;
  const previous = completionSignalMode.value;
  completionSignalMode.value = value;
  isSavingCompletionSignal.value = true;
  try {
    const result = await window.pine.setCompletionSignal({ mode: value });
    completionSignalMode.value = result.mode;
  } catch (error) {
    completionSignalMode.value = previous;
    handleError(error, {
      id: "completion-signal-update",
      title: t("errors.completionSignal.title"),
      description: t("errors.completionSignal.description"),
    });
  } finally {
    isSavingCompletionSignal.value = false;
  }
}

async function loadAttentionNotifications(): Promise<void> {
  if (isSavingAttentionNotifications.value) return;
  isLoadingAttentionNotifications.value = true;
  try {
    if (typeof window.pine?.getAttentionNotifications !== "function") return;
    attentionNotificationsEnabled.value =
      await window.pine.getAttentionNotifications();
  } catch (error) {
    handleError(error, {
      id: "preferences.attentionNotifications.load",
      title: t("errors.attentionNotifications.title"),
      description: t("errors.attentionNotifications.description"),
    });
  } finally {
    isLoadingAttentionNotifications.value = false;
  }
}

async function updateAttentionNotifications(enabled: boolean): Promise<void> {
  if (
    isLoadingAttentionNotifications.value ||
    isSavingAttentionNotifications.value ||
    enabled === attentionNotificationsEnabled.value
  )
    return;
  const previous = attentionNotificationsEnabled.value;
  attentionNotificationsEnabled.value = enabled;
  isSavingAttentionNotifications.value = true;
  try {
    const result = await window.pine.setAttentionNotifications({ enabled });
    attentionNotificationsEnabled.value = result.enabled;
  } catch (error) {
    attentionNotificationsEnabled.value = previous;
    handleError(error, {
      id: "preferences.attentionNotifications.save",
      title: t("errors.attentionNotifications.title"),
      description: t("errors.attentionNotifications.description"),
    });
  } finally {
    isSavingAttentionNotifications.value = false;
  }
}

async function loadDiagnosticLogging(): Promise<void> {
  if (isSavingDiagnosticLogging.value) return;
  isLoadingDiagnosticLogging.value = true;
  try {
    if (typeof window.pine?.getDiagnosticLogging !== "function") return;
    diagnosticLoggingEnabled.value = await window.pine.getDiagnosticLogging();
  } catch (error) {
    handleError(error, {
      id: "diagnostic-logging-load",
      title: t("errors.diagnosticLogging.title"),
      description: t("errors.diagnosticLogging.description"),
    });
  } finally {
    isLoadingDiagnosticLogging.value = false;
  }
}

async function updateDiagnosticLogging(enabled: boolean): Promise<void> {
  if (
    isLoadingDiagnosticLogging.value ||
    isSavingDiagnosticLogging.value ||
    enabled === diagnosticLoggingEnabled.value
  )
    return;
  const previous = diagnosticLoggingEnabled.value;
  diagnosticLoggingEnabled.value = enabled;
  isSavingDiagnosticLogging.value = true;
  try {
    const result = await window.pine.setDiagnosticLogging({ enabled });
    diagnosticLoggingEnabled.value = result.enabled;
  } catch (error) {
    diagnosticLoggingEnabled.value = previous;
    handleError(error, {
      id: "diagnostic-logging-save",
      title: t("errors.diagnosticLogging.title"),
      description: t("errors.diagnosticLogging.description"),
    });
  } finally {
    isSavingDiagnosticLogging.value = false;
  }
}

async function updateContextCompactionStrategy(value: unknown): Promise<void> {
  if (
    !isPineContextCompactionStrategy(value) ||
    value === contextCompactionStrategy.value ||
    isSavingContextCompactionStrategy.value
  ) {
    return;
  }
  const previous = contextCompactionStrategy.value;
  contextCompactionStrategy.value = value;
  isSavingContextCompactionStrategy.value = true;
  try {
    await window.pine.setContextCompactionStrategy({ strategy: value });
  } catch (error) {
    contextCompactionStrategy.value = previous;
    handleError(error, {
      id: "context-compaction-strategy-save",
      title: t("errors.contextCompactionStrategy.title"),
      description: t("errors.contextCompactionStrategy.description"),
    });
  } finally {
    isSavingContextCompactionStrategy.value = false;
  }
}

async function updateContextCompactionRoute(value: unknown): Promise<void> {
  if (
    !isPineContextCompactionRoute(value) ||
    value === contextCompactionRoute.value ||
    isSavingContextCompactionRoute.value
  ) {
    return;
  }
  const previous = contextCompactionRoute.value;
  contextCompactionRoute.value = value;
  isSavingContextCompactionRoute.value = true;
  try {
    await window.pine.setContextCompactionRoute({ route: value });
  } catch (error) {
    contextCompactionRoute.value = previous;
    handleError(error, {
      id: "context-compaction-route-save",
      title: t("errors.contextCompactionRoute.title"),
      description: t("errors.contextCompactionRoute.description"),
    });
  } finally {
    isSavingContextCompactionRoute.value = false;
  }
}

async function loadWebServiceStatus(): Promise<void> {
  if (typeof window.pine?.getWebServiceStatus !== "function") return;
  try {
    webService.value = await window.pine.getWebServiceStatus();
  } catch (error) {
    handleError(error, {
      id: "web-service-status",
      title: t("errors.webService.title"),
      description: t("errors.webService.description"),
    });
  }
}

function openWebServiceDialog(): void {
  const service = activeWebService.value ?? webService.value.provider;
  webProvider.value = webServiceIds.value.some((id) => id === service)
    ? service
    : "parallel";
  webApiKey.value = "";
  isWebServiceDialogOpen.value = true;
}

function selectWebProvider(value: unknown): void {
  const provider = webServiceIds.value.find((id) => id === value);
  if (!provider || provider === webProvider.value) return;
  webProvider.value = provider;
  // A key typed for one service must not be saved for the other.
  webApiKey.value = "";
}

async function saveWebService(): Promise<void> {
  if (!canSaveWebService.value) return;
  isSavingWebService.value = true;
  const apiKey = webApiKey.value.trim();
  try {
    webService.value = await window.pine.setWebService({
      provider: webProvider.value,
      ...(apiKey ? { apiKey } : {}),
    });
    webApiKey.value = "";
    isWebServiceDialogOpen.value = false;
  } catch (error) {
    handleError(error, {
      id: "web-service-save",
      title: t("errors.webService.title"),
      description: t("errors.webService.description"),
    });
  } finally {
    isSavingWebService.value = false;
  }
}

function updateLocale(value: unknown): void {
  if (typeof value !== "string" || !isAppLocale(value)) return;

  locale.value = value;
  document.documentElement.lang = value;
  persistAppLocale(value);
}

function updateTheme(value: unknown): void {
  if (typeof value !== "string" || !isThemePreference(value)) return;
  appearanceStore.setThemePreference(value);
}

/** Everything above the setting changes height too; it stays where it was. */
function updateFontSize(size: FontSize): void {
  const setting = document.getElementById("pine-font-size-setting");
  const viewport = setting?.closest<HTMLElement>(
    '[data-slot="scroll-area-viewport"]',
  );
  const offset = () =>
    setting && viewport
      ? setting.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top
      : 0;
  const before = offset();
  appearanceStore.setFontSize(size);
  if (viewport) viewport.scrollTop += offset() - before;
}

function updateTranscriptMode(value: unknown): void {
  if (value === "standard" || value === "verbose")
    appearanceStore.setTranscriptMode(value);
}

function updatePineColorTheme(value: unknown): void {
  if (typeof value !== "string" || !isProjectColorTheme(value)) return;
  appearanceStore.setPineColorTheme(value);
}

function updateSidebarVibrancy(value: boolean): void {
  appearanceStore.setSidebarVibrancy(value);
}

/** The Monet font family lives in the profile so every window follows it. */
function updateMonetFont(value: boolean): void {
  profileDraft.monetMode = value;
  appearanceStore.setReadingFont(value);
}

/** Open preferences at a section, including the sidebar's project manager. */
function open(section?: PreferenceSection): void {
  if (isOpen.value) {
    void openAt(section ?? null);
    return;
  }
  requestedSection = section ?? null;
  isOpen.value = true;
}

/** Goes to a section that is asked for, or else to where settings start. */
async function openAt(section: PreferenceSection | null): Promise<void> {
  revealing += 1;
  isSectionShown.value = section !== null;
  await goTo(section ?? "general");
  if (section !== "octavo" || useOctavoOfferStore().shown === null) return;
  // An offer inside it is what to look at; it scrolls there once it loads.
  outline.release();
  sectionPane.value
    ?.querySelector("[data-settings-section=octavo] [data-highlighted]")
    ?.scrollIntoView({ block: "center" });
}

const sectionPane = useTemplateRef<HTMLElement>("sectionPane");

const sectionViewport = () =>
  sectionPane.value?.querySelector<HTMLElement>(
    "[data-preferences-section-scroll] > [data-slot=scroll-area-viewport]",
  ) ?? undefined;

const sectionElement = (section: PreferenceSection) =>
  sectionPane.value?.querySelector<HTMLElement>(
    `[data-settings-section="${section}"]`,
  ) ?? undefined;

/** The title of a group or setting in a section, by its message key. */
function findTitle(
  section: PreferenceSection,
  key: string,
  nth = 0,
): HTMLElement | undefined {
  const titles = [
    ...(sectionElement(section)?.querySelectorAll<HTMLElement>(
      ":is([data-slot=field-label], [data-slot=field-legend])",
    ) ?? []),
  ];
  if (titles.length === 0) return undefined;
  // The remote control title shows the brand as a logo, not as text.
  const wanted = t(key, { brand: "" }).replace(/\s+/g, "");
  const copy = (element: HTMLElement) =>
    element.textContent.replace(/\s+/g, "");
  // A badge can follow a title, so its start is enough without a whole match.
  return (
    titles.filter((element) => copy(element) === wanted)[nth] ??
    titles.find((element) => copy(element).startsWith(wanted))
  );
}

function showSection(section: PreferenceSection): void {
  showPage("forward", () => {
    activeSection.value = section;
    isSectionShown.value = true;
  });
}

function showSectionList(): void {
  showPage("back", () => (isSectionShown.value = false));
}

/** Dictation does not transcribe every interface language. */
const hasDictation = computed(
  () => dictationStore.available && canDictateIn(locale.value),
);
/** What this platform or window does not offer: not in the search or menu. */
const unavailableSettings = computed(() => {
  // Signed out, its page only offers to sign in.
  const hasSync =
    syncStore.isAvailable && (accountStore.isSignedIn || syncStore.isCloud);
  return new Set(
    Object.entries({
      "preferences.swipeGestures": !isPhone.value,
      "preferences.quickComposer": isDesktop,
      "preferences.quickComposerCapture.title": hasQuickComposerCapture,
      "preferences.dictationDevice.title": hasDictation.value,
      "preferences.runInBackground": supportsRunInBackground.value,
      "preferences.startupAnimation": appearanceStore.supportsStartupAnimation,
      "preferences.keepAwakeWhileWorking.title": hasDesktopSwitches,
      "preferences.sidebarVibrancy": supportsSidebarVibrancy.value,
      "preferences.octavoInModelMenu.title": accountStore.isAvailable,
      "preferences.connectionReports.title": accountStore.isAvailable,
      "preferences.sync.settings": hasSync && syncStore.hasSettings,
      "preferences.sync.cloud": hasSync && syncStore.hasProjects,
      "preferences.sync.private": hasSync,
      "preferences.piProviders.title": hasPiProviders,
      "preferences.piProviders.group": hasPiProviders,
      "preferences.remoteKeepAwake.title": hasRemoteKeepAwake,
      "preferences.relayRemote.title": hasRelayRemote,
      "preferences.wechatRemote.title": hasWeChatRemote,
    })
      .filter(([, available]) => !available)
      .map(([title]) => title),
  );
});
const { shown: octavoReferrals } = useOctavoReferrals();
/** What Octavo's section shows for the account and an old key. */
const octavoOutline = computed(() => [
  ...(accountStore.isAvailable ? ["preferences.aldineAccount.name"] : []),
  ...(accountStore.isSignedIn
    ? [
        "preferences.aldineAccount.plan",
        ...(accountStore.hasCredits
          ? ["preferences.aldineAccount.credits"]
          : []),
        ...(octavoReferrals.value
          ? ["preferences.aldineAccount.referrals.title"]
          : []),
        "preferences.octavo.modelsGroup",
      ]
    : []),
  ...(accountStore.isAvailable ? ["preferences.connectionReports.group"] : []),
  ...(modelsStore.hasRetiredOctavoKey ? ["preferences.octavo.keyGroup"] : []),
]);

function outlineOf(section: PreferenceSection): string[] {
  if (section === "octavo") return octavoOutline.value;
  return (SETTINGS_OUTLINE[section] ?? []).filter(
    (title) => !unavailableSettings.value.has(title),
  );
}

/** A place in the settings: a section, or one of its groups. */
type Place = PreferenceSection | `${PreferenceSection}/${string}`;
const placeOf = (section: PreferenceSection, group?: string): Place =>
  group === undefined ? section : `${section}/${group}`;
function splitPlace(place: string): [PreferenceSection, string | undefined] {
  const [section, group] = place.split("/");
  return [section as PreferenceSection, group];
}

const places = computed(() =>
  sections.value.flatMap(({ id }) => [
    placeOf(id),
    ...outlineOf(id).map((group) => placeOf(id, group)),
  ]),
);

function findPlace(place: string): HTMLElement | undefined {
  const [section, group] = splitPlace(place);
  if (group === undefined)
    return (
      sectionElement(section)?.querySelector<HTMLElement>(
        "[data-slot=settings-section-title]",
      ) ?? undefined
    );
  const [title, nth = "0"] = group.split("#");
  return findTitle(section, title, Number(nth));
}

/** The place being read is marked in the menu as the settings scroll. */
const outline = useOutlineSpy({
  headings: () => places.value,
  viewport: sectionViewport,
  find: findPlace,
});
const activeGroup = computed(() =>
  outline.current.value ? splitPlace(outline.current.value)[1] : undefined,
);
watch(outline.current, (place) => {
  if (place && !isPhone.value) activeSection.value = splitPlace(place)[0];
});
// Groups come and go with the Octavo account.
watch(places, () => !isPhone.value && outline.update(), { flush: "post" });

function onSectionScroll(event: Event): void {
  if (!isPhone.value && event.target === sectionViewport()) outline.update();
}

/** The user takes over scrolling the settings, unless they use the menu. */
function onSectionInput(event: Event): void {
  const target = event.target;
  if (!(target instanceof Element) || target.closest("nav")) return;
  revealing += 1;
  outline.release();
}

/** A phone starts each section at its top, not where the last was scrolled. */
watch(
  [activeSection, isSectionShown],
  () => {
    const viewport = sectionViewport();
    if (viewport && isPhone.value) viewport.scrollTop = 0;
  },
  { flush: "post" },
);
// A window that grows past the phone layout shows every section again.
watch(
  isPhone,
  (phone) => {
    if (!phone && isOpen.value) void goTo(activeSection.value);
  },
  { flush: "post" },
);

/** Scrolls to a place, or on a phone shows its section. */
async function goTo(
  section: PreferenceSection,
  group?: string,
  glides = false,
): Promise<void> {
  activeSection.value = section;
  if (isPhone.value) return;
  await outline.pick(placeOf(section, group), glides);
}

/** Farther places are jumped to: a glide would build all it passes. */
function isNearby(place: Place): boolean {
  const viewport = sectionViewport()?.getBoundingClientRect();
  const top = findPlace(place)?.getBoundingClientRect().top;
  return (
    viewport !== undefined &&
    top !== undefined &&
    Math.abs(top - viewport.top) < viewport.height * 2
  );
}

function selectInMenu(section: PreferenceSection, group?: string): void {
  revealing += 1;
  if (isPhone.value) showSection(section);
  else
    void goTo(
      section,
      group,
      !prefersReducedMotion() && isNearby(placeOf(section, group)),
    );
}

const searchQuery = ref("");
const isSearching = computed(() => searchQuery.value.trim() !== "");
const settingsMenu = useTemplateRef<{ keepInView(glide: boolean): void }>(
  "settingsMenu",
);
// The menu comes back at its top, not where the search has led.
watch(
  isSearching,
  (searching) => !searching && settingsMenu.value?.keepInView(false),
  { flush: "post" },
);
/** Names the copy of a searched setting is filled in with. */
const SEARCH_PARAMETERS = { brand: "Aldine", shortcut: "" };
const searchResults = computed(() => {
  if (!isSearching.value) return [];
  const labels = new Map(sections.value.map(({ id, label }) => [id, label]));
  return searchSettings(
    [
      ...sections.value.map(({ id, label }) => ({
        key: id,
        section: id,
        sectionLabel: undefined,
        title: label,
        text: "",
      })),
      ...SETTINGS_INDEX.filter(
        ({ section, title }) =>
          labels.has(section) && !unavailableSettings.value.has(title),
      ).map(({ section, title, text = [] }) => ({
        key: title,
        section,
        sectionLabel: labels.get(section),
        title: t(title, SEARCH_PARAMETERS),
        text: text.map((key) => t(key, SEARCH_PARAMETERS)).join(" "),
      })),
    ],
    searchQuery.value,
  );
});
type SearchResult = (typeof searchResults.value)[number];

let revealing = 0;

/** Opens a result's section and, for a single setting, brings it into view. */
async function openResult(result: SearchResult): Promise<void> {
  const reveal = ++revealing;
  if (isPhone.value) showSection(result.section);
  else await goTo(result.section);
  if (!result.sectionLabel) return;
  // Some sections load their settings after they open.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await nextTick();
    if (reveal !== revealing) return;
    const title = findTitle(result.section, result.key);
    if (title) {
      // The menu marks its group, though another may be at the top.
      const group = outlineOf(result.section)
        .filter((candidate) => {
          const heading = findPlace(placeOf(result.section, candidate));
          return (
            heading === title ||
            (heading?.compareDocumentPosition(title) ?? 0) &
              Node.DOCUMENT_POSITION_FOLLOWING
          );
        })
        .at(-1);
      outline.mark(placeOf(result.section, group));
      revealSetting(
        title.closest<HTMLElement>(
          "[data-slot=field], [data-slot=field-set]",
        ) ?? title,
      );
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

function revealSetting(setting: HTMLElement): void {
  const viewport = setting.closest<HTMLElement>(
    "[data-slot=scroll-area-viewport]",
  );
  if (!viewport) return;
  const box = setting.getBoundingClientRect();
  const view = viewport.getBoundingClientRect();
  viewport.scrollTop +=
    box.top - view.top - Math.max(0, (view.height - box.height) / 2);
  const tint = "color-mix(in oklab, var(--foreground) 8%, transparent)";
  const shown = {
    backgroundColor: tint,
    borderRadius: "4px",
    boxShadow: `0 0 0 8px ${tint}`,
  };
  setting.animate?.(
    [
      shown,
      { ...shown, offset: 0.5 },
      {
        backgroundColor: "transparent",
        borderRadius: "4px",
        boxShadow: "0 0 0 8px transparent",
      },
    ],
    { duration: 1600, easing: "ease-out" },
  );
}

/** Enter opens the first result, but not while an input method composes. */
function onSearchEnter(event: KeyboardEvent): void {
  const first = searchResults.value[0];
  if (first && !event.isComposing) void openResult(first);
}

/** Escape clears the search first and closes the dialog after that. */
function onEscape(event: Event): void {
  if (!searchQuery.value || (isPhone.value && isSectionShown.value)) return;
  event.preventDefault();
  searchQuery.value = "";
}

const activeSectionLabel = computed(
  () => sections.value.find(({ id }) => id === activeSection.value)?.label,
);

/** The memory setting links to the memory manager, which the window hosts. */
function openMemoryManager(): void {
  isOpen.value = false;
  emit("manageMemory");
}

/** The first-run setup covers the window, so it takes the settings' place. */
function runSetupAssistant(): void {
  isOpen.value = false;
  onboarding.open();
}

/** A phone builds only the section it shows. */
const isInPage = (section: PreferenceSection) =>
  sections.value.some(({ id }) => id === section) &&
  (!isPhone.value || activeSection.value === section);
const sectionProps = (section: PreferenceSection) => ({
  id: section,
  title: sections.value.find(({ id }) => id === section)?.label ?? "",
  isOpened: activeSection.value === section,
  isPhone: isPhone.value,
});

/**
 * Closes for something that takes the window next, so the focus does not
 * return to the settings button.
 */
let leavesFocus = false;
function dismiss(): void {
  if (!isOpen.value) return;
  leavesFocus = true;
  isOpen.value = false;
}
function onCloseAutoFocus(event: Event): void {
  if (!leavesFocus) return;
  leavesFocus = false;
  event.preventDefault();
}

defineExpose({ open, dismiss, sections });
</script>

<template>
  <Dialog v-model:open="isOpen">
    <DialogTrigger as-child>
      <Button
        data-slot="pine-preferences-trigger"
        class="relative"
        variant="ghost"
        size="icon-sm"
        :aria-label="t('preferences.open')"
        :title="t('preferences.open')"
      >
        <SettingsIcon />
        <!-- Holding Cmd/Ctrl shows the shortcut just below the gear. -->
        <ModifierShortcut
          class="pointer-events-none absolute top-full left-1/2 z-50 mt-1 -translate-x-1/2"
          key-label=","
        />
      </Button>
    </DialogTrigger>

    <DialogContent
      data-dialog-pages
      :class="[
        'flex h-[min(40rem,calc(100vh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl',
        PHONE_FULLSCREEN_DIALOG,
      ]"
      @escape-key-down="onEscape"
      @close-auto-focus="onCloseAutoFocus"
    >
      <DialogHeader
        v-if="isPhone && isSectionShown"
        class="flex-row items-center gap-2 px-4 pt-4 pb-2 pr-16"
      >
        <Button
          data-testid="pine-preferences-back"
          variant="secondary"
          size="icon-sm"
          :aria-label="t('common.back')"
          @click="showSectionList"
        >
          <ChevronLeftIcon />
        </Button>
        <DialogTitle class="leading-7">{{ activeSectionLabel }}</DialogTitle>
        <DialogDescription class="sr-only">
          {{ t("preferences.description") }}
        </DialogDescription>
      </DialogHeader>
      <DialogHeader v-else class="px-6 pt-6 pb-4 pr-16">
        <DialogTitle>{{ t("preferences.title") }}</DialogTitle>
        <DialogDescription>
          {{ t("preferences.description") }}
        </DialogDescription>
      </DialogHeader>

      <div
        ref="sectionPane"
        class="flex min-h-0 flex-1"
        @scroll.capture.passive="onSectionScroll"
        @wheel.passive="onSectionInput"
        @touchmove.passive="onSectionInput"
        @pointerdown="onSectionInput"
        @keydown="onSectionInput"
      >
        <nav
          v-show="!isPhone || !isSectionShown"
          :class="[
            'flex min-h-0 shrink-0 flex-col',
            isPhone ? 'w-full' : 'w-max max-w-56 min-w-44 border-r bg-muted/20',
          ]"
          :aria-label="t('preferences.sectionsLabel')"
        >
          <ScrollArea
            class="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]]:scroll-fade"
          >
            <!-- The menu keeps its width while results take its place. -->
            <div
              :class="[
                'px-2 max-sm:px-3',
                isSearching ? 'invisible h-0 overflow-hidden' : 'py-2',
              ]"
            >
              <SettingsMenu
                ref="settingsMenu"
                :items="menuItems"
                :active="isPhone ? undefined : activeSection"
                :active-child="activeGroup"
                :is-touch="isPhone"
                @select="selectInMenu"
              />
            </div>
            <div
              v-if="isSearching"
              data-testid="pine-preferences-results"
              class="flex flex-col gap-0.5 px-2 py-2 [contain:inline-size] max-sm:px-3"
            >
              <button
                v-for="result in searchResults"
                :key="result.key"
                type="button"
                data-slot="settings-search-result"
                class="flex min-w-0 flex-col gap-0.5 rounded-xl px-3 py-2 text-start outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-muted"
                @click="openResult(result)"
              >
                <span class="text-sm">{{ result.title }}</span>
                <span
                  v-if="result.sectionLabel"
                  class="text-xs text-muted-foreground"
                  >{{ result.sectionLabel }}</span
                >
              </button>
              <p
                v-if="searchResults.length === 0"
                role="status"
                class="px-3 py-2 text-sm text-muted-foreground"
              >
                {{ t("preferences.search.empty") }}
              </p>
            </div>
          </ScrollArea>
          <div class="p-2 [contain:inline-size] max-sm:p-4">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                v-model="searchQuery"
                data-testid="pine-preferences-search"
                :aria-label="t('preferences.search.label')"
                :placeholder="t('preferences.search.label')"
                autocomplete="off"
                spellcheck="false"
                @keydown.enter="onSearchEnter"
              />
              <InputGroupAddon v-if="searchQuery" align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  :aria-label="t('preferences.search.clear')"
                  @click="searchQuery = ''"
                >
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </nav>

        <ScrollArea
          v-show="!isPhone || isSectionShown"
          data-preferences-section-scroll
          :class="[
            'min-h-0 min-w-0 flex-1 [&_[data-slot=scroll-area-viewport]]:scroll-fade',
            // The menu shows where one is, and moves there.
            !isPhone && '[&>[data-slot=scroll-area-scrollbar]]:hidden',
          ]"
        >
          <SettingsSection
            v-if="isInPage('general')"
            v-bind="sectionProps('general')"
          >
            <FieldGroup>
              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.language") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="responsive">
                    <FieldTitle id="pine-language-setting">
                      {{ t("preferences.language") }}
                    </FieldTitle>
                    <Select
                      :model-value="locale"
                      @update:model-value="updateLocale"
                    >
                      <SelectTrigger
                        data-testid="pine-language-select"
                        class="w-fit"
                        aria-labelledby="pine-language-setting"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem
                            v-for="option in APP_LOCALES"
                            :key="option"
                            :value="option"
                          >
                            {{ APP_LOCALE_NAMES[option] }}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field orientation="responsive">
                    <FieldContent>
                      <FieldTitle id="pine-currency-setting">
                        {{ t("preferences.currency") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.currencyDescription") }}
                      </FieldDescription>
                    </FieldContent>
                    <Select
                      :model-value="currencyStore.preference"
                      @update:model-value="
                        (value) =>
                          currencyStore.setPreference(
                            value as typeof currencyStore.preference,
                          )
                      "
                    >
                      <SelectTrigger
                        data-testid="pine-currency-select"
                        class="w-fit"
                        aria-labelledby="pine-currency-setting"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="auto">
                            {{
                              t("preferences.currencyAuto", {
                                currency: currencyStore.systemCurrency,
                              })
                            }}
                          </SelectItem>
                          <SelectItem
                            v-for="code in currencyStore.options"
                            :key="code"
                            :value="code"
                          >
                            {{ code }}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-show-cost-setting">
                        {{ t("preferences.showCost") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.showCostDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-show-cost-toggle"
                      :model-value="appearanceStore.showCost"
                      aria-labelledby="pine-show-cost-setting"
                      @update:model-value="appearanceStore.setShowCost"
                    />
                  </Field>

                  <!-- A phone's conversation has no wheels. -->
                  <Field v-if="!isPhone" orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-swipe-gestures-setting">
                        {{ t("preferences.swipeGestures") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.swipeGesturesDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-swipe-gestures-toggle"
                      :model-value="appearanceStore.swipeGestures"
                      aria-labelledby="pine-swipe-gestures-setting"
                      @update:model-value="appearanceStore.setSwipeGestures"
                    />
                  </Field>

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-help-guides-setting">
                        {{ t("preferences.helpGuides") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.helpGuidesDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-help-guides-toggle"
                      :model-value="appearanceStore.helpGuides"
                      aria-labelledby="pine-help-guides-setting"
                      @update:model-value="appearanceStore.setHelpGuides"
                    />
                  </Field>

                  <Field
                    v-if="appearanceStore.helpGuides"
                    orientation="horizontal"
                  >
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-first-use-hints-setting">
                        {{ t("help.firstUseHints") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("help.firstUseHintsDescription") }}
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-first-use-hints-reset"
                      type="button"
                      variant="outline"
                      size="sm"
                      :disabled="!firstUseHints.hasDismissed"
                      aria-describedby="pine-first-use-hints-setting"
                      @click="firstUseHints.reset()"
                    >
                      <RotateCcwIcon data-icon="inline-start" />
                      {{ t("help.firstUseHintsReset") }}
                    </Button>
                  </Field>

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-setup-assistant-setting">
                        {{ t("preferences.setupAssistant") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.setupAssistantDescription") }}
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-setup-assistant-run"
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-describedby="pine-setup-assistant-setting"
                      @click="runSetupAssistant"
                    >
                      <RocketIcon data-icon="inline-start" />
                      {{ t("preferences.setupAssistantRun") }}
                    </Button>
                  </Field>
                </FieldGroup>
              </FieldSet>

              <FieldSeparator />

              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.notifications") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-completion-signal-setting">
                        {{ t("preferences.completionSignal") }}
                      </FieldTitle>
                    </div>
                    <Select
                      :model-value="completionSignalMode"
                      :disabled="
                        isLoadingCompletionSignal || isSavingCompletionSignal
                      "
                      @update:model-value="updateCompletionSignal"
                    >
                      <SelectTrigger
                        data-testid="pine-completion-signal-select"
                        class="w-fit"
                        aria-labelledby="pine-completion-signal-setting"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="off">
                            {{ t("preferences.completionSignalOff") }}
                          </SelectItem>
                          <SelectItem value="notification">
                            {{ t("preferences.completionSignalNotification") }}
                          </SelectItem>
                          <SelectItem value="notification-sound">
                            {{
                              t("preferences.completionSignalNotificationSound")
                            }}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-attention-notifications-setting">
                        {{ t("preferences.attentionNotifications") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.attentionNotificationsDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-attention-notifications-toggle"
                      :model-value="attentionNotificationsEnabled"
                      :disabled="
                        isLoadingAttentionNotifications ||
                        isSavingAttentionNotifications
                      "
                      aria-labelledby="pine-attention-notifications-setting"
                      @update:model-value="updateAttentionNotifications"
                    />
                  </Field>
                </FieldGroup>
              </FieldSet>

              <FieldSeparator />

              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.system") }}</FieldLegend
                >
                <FieldGroup>
                  <Field v-if="isDesktop" orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-quick-composer-setting">
                        {{ t("preferences.quickComposer") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{
                          t("preferences.quickComposerDescription", {
                            shortcut: quickComposerShortcut,
                          })
                        }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-quick-composer-toggle"
                      :model-value="quickComposerEnabled"
                      :disabled="
                        isLoadingQuickComposer || isSavingQuickComposer
                      "
                      aria-labelledby="pine-quick-composer-setting"
                      @update:model-value="updateQuickComposer"
                    />
                  </Field>

                  <DesktopSwitchSetting
                    v-if="hasQuickComposerCapture"
                    name="quickComposerCapture"
                    :disabled="!quickComposerEnabled"
                  />

                  <DictationDeviceSetting v-if="hasDictation" />

                  <Field
                    v-if="supportsRunInBackground"
                    orientation="horizontal"
                  >
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-run-in-background-setting">
                        {{ t("preferences.runInBackground") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t(runInBackgroundDescriptionKey) }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-run-in-background-toggle"
                      :model-value="runInBackground"
                      :disabled="
                        isLoadingRunInBackground || isSavingRunInBackground
                      "
                      aria-labelledby="pine-run-in-background-setting"
                      @update:model-value="updateRunInBackground"
                    />
                  </Field>

                  <DesktopSwitchSetting
                    v-if="hasDesktopSwitches"
                    name="keepAwakeWhileWorking"
                  />

                  <NetworkProxySettings />

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 items-baseline gap-2">
                      <FieldLabel for="pine-diagnostic-logging-toggle">
                        {{ t("preferences.diagnosticLogging") }}
                      </FieldLabel>
                      <HelpHint :label="t('preferences.diagnosticLoggingHelp')">
                        {{ t("preferences.diagnosticLoggingDescription") }}
                      </HelpHint>
                    </div>
                    <Switch
                      id="pine-diagnostic-logging-toggle"
                      data-testid="pine-diagnostic-logging-toggle"
                      :model-value="diagnosticLoggingEnabled"
                      :disabled="
                        isLoadingDiagnosticLogging || isSavingDiagnosticLogging
                      "
                      @update:model-value="updateDiagnosticLogging"
                    />
                  </Field>
                </FieldGroup>
              </FieldSet>
            </FieldGroup>
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('appearance')"
            v-bind="sectionProps('appearance')"
          >
            <FieldGroup>
              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.theme") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="responsive">
                    <FieldTitle id="pine-appearance-setting">
                      {{ t("preferences.appearance") }}
                    </FieldTitle>
                    <Select
                      :model-value="themePreference"
                      @update:model-value="updateTheme"
                    >
                      <SelectTrigger
                        class="w-fit"
                        aria-labelledby="pine-appearance-setting"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="system">
                            {{ t("preferences.themeSystem") }}
                          </SelectItem>
                          <SelectItem value="light">
                            {{ t("preferences.themeLight") }}
                          </SelectItem>
                          <SelectItem value="dark">
                            {{ t("preferences.themeDark") }}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FontSizeSlider
                      :size="appearanceStore.fontSize"
                      @change="updateFontSize"
                    />
                  </Field>

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-color-theme-setting">
                        {{ t("preferences.defaultColorTheme") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.defaultColorThemeDescription") }}
                      </FieldDescription>
                    </div>
                    <Select
                      :model-value="pineColorTheme"
                      @update:model-value="updatePineColorTheme"
                    >
                      <SelectTrigger
                        class="w-fit justify-start [&>*:last-child]:ml-auto"
                        aria-labelledby="pine-color-theme-setting"
                      >
                        <span
                          aria-hidden="true"
                          class="size-3 shrink-0 rounded-full ring-1 ring-border"
                          :style="{
                            backgroundColor:
                              selectedPineColorThemeOption?.swatch,
                          }"
                        />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper" align="end">
                        <SelectGroup>
                          <SelectItem
                            v-for="option in PROJECT_COLOR_THEME_OPTIONS"
                            :key="option.value"
                            :value="option.value"
                          >
                            <span class="flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                class="size-3 rounded-full ring-1 ring-border"
                                :style="{ backgroundColor: option.swatch }"
                              />
                              {{
                                t(`projects.editor.colorThemes.${option.value}`)
                              }}
                            </span>
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-composer-glow-setting">
                        {{ t("preferences.composerGlow") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.composerGlowDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-composer-glow-toggle"
                      :model-value="appearanceStore.composerGlow"
                      aria-labelledby="pine-composer-glow-setting"
                      @update:model-value="appearanceStore.setComposerGlow"
                    />
                  </Field>

                  <Field
                    v-if="appearanceStore.supportsStartupAnimation"
                    orientation="horizontal"
                  >
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-startup-animation-setting">
                        {{ t("preferences.startupAnimation") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.startupAnimationDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-startup-animation-toggle"
                      :model-value="appearanceStore.startupAnimation"
                      aria-labelledby="pine-startup-animation-setting"
                      @update:model-value="appearanceStore.setStartupAnimation"
                    />
                  </Field>

                  <Field
                    v-if="supportsSidebarVibrancy"
                    orientation="horizontal"
                  >
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-sidebar-vibrancy-setting">
                        {{ t("preferences.sidebarVibrancy") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.sidebarVibrancyDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-sidebar-vibrancy-toggle"
                      :model-value="appearanceStore.sidebarVibrancy"
                      aria-labelledby="pine-sidebar-vibrancy-setting"
                      @update:model-value="updateSidebarVibrancy"
                    />
                  </Field>

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle
                        id="pine-monet-font-setting"
                        style="font-family: var(--font-reading)"
                      >
                        {{ t("preferences.monetFont") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.monetFontDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-monet-font-toggle"
                      :model-value="profileDraft.monetMode"
                      aria-labelledby="pine-monet-font-setting"
                      @update:model-value="updateMonetFont"
                    />
                  </Field>
                </FieldGroup>
              </FieldSet>

              <FieldSeparator />

              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.reading") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-transcript-mode-setting">
                        {{ t("preferences.transcriptMode") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.transcriptModeDescription") }}
                      </FieldDescription>
                    </div>
                    <Select
                      :model-value="appearanceStore.transcriptMode"
                      @update:model-value="updateTranscriptMode"
                    >
                      <SelectTrigger
                        data-testid="pine-transcript-mode-select"
                        class="w-fit"
                        aria-labelledby="pine-transcript-mode-setting"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="standard">
                            {{ t("preferences.transcriptModeStandard") }}
                          </SelectItem>
                          <SelectItem value="verbose">
                            {{ t("preferences.transcriptModeVerbose") }}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-invert-documents-setting">
                        {{ t("preferences.invertDocuments") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.invertDocumentsDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-invert-documents-toggle"
                      :model-value="appearanceStore.invertDocuments"
                      aria-labelledby="pine-invert-documents-setting"
                      @update:model-value="appearanceStore.setInvertDocuments"
                    />
                  </Field>
                </FieldGroup>
              </FieldSet>
            </FieldGroup>
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('models')"
            v-bind="sectionProps('models')"
          >
            <FieldGroup>
              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.defaultModel") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-default-model-setting">
                        <OctavoInUseIcon :model="defaultSelectedModel" />
                        {{
                          defaultSelectedModel?.name ??
                          t("preferences.defaultModelUnset")
                        }}
                      </FieldTitle>
                      <FieldDescription>
                        {{
                          defaultSelectedModel
                            ? t("preferences.defaultModelSetDescription")
                            : t("preferences.defaultModelUnsetDescription")
                        }}
                      </FieldDescription>
                    </div>
                    <div class="flex shrink-0 items-center gap-2">
                      <Button
                        v-if="defaultSelectedModel"
                        data-testid="pine-default-model-clear-button"
                        variant="ghost"
                        size="sm"
                        :disabled="isClearingDefaultModel"
                        @click="clearDefaultModel"
                      >
                        <XIcon data-icon="inline-start" />
                        {{ t("preferences.clearDefaultModel") }}
                      </Button>
                      <Button
                        data-testid="pine-default-model-button"
                        variant="outline"
                        size="sm"
                        @click="isDefaultModelPickerOpen = true"
                      >
                        <CpuIcon data-icon="inline-start" />
                        {{ t("preferences.selectUtilityModel") }}
                      </Button>
                    </div>
                  </Field>
                </FieldGroup>
              </FieldSet>

              <FieldSeparator />

              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.modelCatalog") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-model-catalog-refresh-setting">
                        {{ t("preferences.modelCatalogRefresh") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.modelCatalogRefreshDescription") }}
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-model-catalog-refresh-button"
                      variant="outline"
                      size="sm"
                      :disabled="isRefreshingModelCatalog"
                      :aria-busy="isRefreshingModelCatalog"
                      aria-labelledby="pine-model-catalog-refresh-setting"
                      @click="refreshModelCatalog"
                    >
                      <Spinner
                        v-if="isRefreshingModelCatalog"
                        data-icon="inline-start"
                      />
                      <RefreshCwIcon v-else data-icon="inline-start" />
                      {{
                        isRefreshingModelCatalog
                          ? t("preferences.modelCatalogRefreshing")
                          : t("preferences.modelCatalogRefreshAction")
                      }}
                    </Button>
                  </Field>
                </FieldGroup>
              </FieldSet>

              <template v-if="hasPiProviders">
                <FieldSeparator />
                <PiProvidersSettings />
              </template>

              <FieldSeparator />

              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.modelRoles") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle
                        id="pine-utility-model-setting"
                        class="flex-wrap"
                      >
                        <OctavoInUseIcon :model="utilitySelectedModel" />
                        {{ t("preferences.utilityModel") }}
                        <AutomaticModelBadge
                          v-if="utilitySelectedModel"
                          :source="modelsStore.utilitySelection?.automatic"
                        />
                      </FieldTitle>
                      <FieldDescription>
                        {{
                          utilitySelectedModel?.name ??
                          t("preferences.noUtilityModelSelected")
                        }}
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-utility-model-button"
                      variant="outline"
                      size="sm"
                      aria-labelledby="pine-utility-model-setting"
                      @click="isUtilityModelPickerOpen = true"
                    >
                      <CpuIcon data-icon="inline-start" />
                      {{ t("preferences.selectUtilityModel") }}
                    </Button>
                  </Field>

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle
                        id="pine-approval-model-setting"
                        class="flex-wrap"
                      >
                        <OctavoInUseIcon
                          :model="approvalSelectedModel ?? utilitySelectedModel"
                        />
                        {{ t("preferences.approvalModel") }}
                        <AutomaticModelBadge
                          :source="
                            followedBy(
                              approvalSelectedModel,
                              modelsStore.approvalSelection,
                            )
                          "
                        />
                      </FieldTitle>
                      <FieldDescription>
                        {{
                          approvalSelectedModel?.name ??
                          utilitySelectedModel?.name ??
                          t("preferences.noUtilityModelSelected")
                        }}
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-approval-model-button"
                      variant="outline"
                      size="sm"
                      aria-labelledby="pine-approval-model-setting"
                      @click="isApprovalModelPickerOpen = true"
                    >
                      <CpuIcon data-icon="inline-start" />
                      {{ t("preferences.selectUtilityModel") }}
                    </Button>
                  </Field>

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle
                        id="pine-prompt-rewrite-model-setting"
                        class="flex-wrap"
                      >
                        <OctavoInUseIcon
                          :model="
                            promptRewriteSelectedModel ?? utilitySelectedModel
                          "
                        />
                        {{ t("preferences.promptRewriteModel") }}
                        <AutomaticModelBadge
                          :source="
                            followedBy(
                              promptRewriteSelectedModel,
                              modelsStore.promptRewriteSelection,
                            )
                          "
                        />
                      </FieldTitle>
                      <FieldDescription>
                        {{
                          promptRewriteSelectedModel?.name ??
                          utilitySelectedModel?.name ??
                          t("preferences.noUtilityModelSelected")
                        }}
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-prompt-rewrite-model-button"
                      variant="outline"
                      size="sm"
                      aria-labelledby="pine-prompt-rewrite-model-setting"
                      @click="isPromptRewriteModelPickerOpen = true"
                    >
                      <CpuIcon data-icon="inline-start" />
                      {{ t("preferences.selectUtilityModel") }}
                    </Button>
                  </Field>

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle
                        id="pine-live-translation-model-setting"
                        class="flex-wrap"
                      >
                        <OctavoInUseIcon
                          :model="
                            liveTranslationSelectedModel ?? utilitySelectedModel
                          "
                        />
                        {{ t("preferences.liveTranslationModel") }}
                        <AutomaticModelBadge
                          :source="
                            followedBy(
                              liveTranslationSelectedModel,
                              modelsStore.liveTranslationSelection,
                            )
                          "
                        />
                      </FieldTitle>
                      <FieldDescription>
                        {{
                          liveTranslationSelectedModel?.name ??
                          utilitySelectedModel?.name ??
                          t("preferences.noUtilityModelSelected")
                        }}
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-live-translation-model-button"
                      variant="outline"
                      size="sm"
                      aria-labelledby="pine-live-translation-model-setting"
                      @click="isLiveTranslationModelPickerOpen = true"
                    >
                      <CpuIcon data-icon="inline-start" />
                      {{ t("preferences.selectUtilityModel") }}
                    </Button>
                  </Field>

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle
                        id="pine-image-model-setting"
                        class="flex-wrap"
                      >
                        <OctavoInUseIcon :model="imageSelectedModel" />
                        {{ t("preferences.imageModel") }}
                        <AutomaticModelBadge
                          v-if="
                            imageSelectedModel &&
                            (imageSelectedModel.usesSubscription ||
                              imageProviderConfigured)
                          "
                          :source="modelsStore.imageSelection?.automatic"
                        />
                      </FieldTitle>
                      <FieldDescription
                        v-if="
                          imageSelectedModel?.usesSubscription ||
                          imageProviderConfigured
                        "
                        >{{ imageModelSummary }}</FieldDescription
                      >
                      <FieldDescription v-else>
                        <I18nT
                          keypath="preferences.imageModelUnconfigured"
                          scope="global"
                        >
                          <template #link>
                            <SettingsLink
                              data-testid="pine-image-manage-providers-link"
                              @click="openImageModelPicker('providers')"
                              >{{
                                t("models.picker.manageServiceOrModel")
                              }}</SettingsLink
                            >
                          </template>
                        </I18nT>
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-image-model-button"
                      variant="outline"
                      size="sm"
                      aria-labelledby="pine-image-model-setting"
                      @click="openImageModelPicker('models')"
                    >
                      <CpuIcon data-icon="inline-start" />
                      {{ t("preferences.selectImageModel") }}
                    </Button>
                  </Field>

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-video-model-setting">
                        <OctavoInUseIcon :model="videoSelectedModel" />
                        {{ t("preferences.videoModel") }}
                      </FieldTitle>
                      <FieldDescription v-if="videoProviderConfigured">{{
                        videoModelSummary
                      }}</FieldDescription>
                      <FieldDescription v-else>
                        <I18nT
                          keypath="preferences.videoModelUnconfigured"
                          scope="global"
                        >
                          <template #link>
                            <SettingsLink
                              data-testid="pine-video-manage-providers-link"
                              @click="openVideoModelPicker('providers')"
                              >{{
                                t("models.picker.manageServiceOrModel")
                              }}</SettingsLink
                            >
                          </template>
                        </I18nT>
                      </FieldDescription>
                    </div>
                    <Button
                      data-testid="pine-video-model-button"
                      variant="outline"
                      size="sm"
                      aria-labelledby="pine-video-model-setting"
                      @click="openVideoModelPicker('models')"
                    >
                      <CpuIcon data-icon="inline-start" />
                      {{ t("preferences.selectVideoModel") }}
                    </Button>
                  </Field>

                  <DecisionsModelSettings />
                </FieldGroup>
              </FieldSet>
            </FieldGroup>
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('agent')"
            v-bind="sectionProps('agent')"
          >
            <FieldGroup>
              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.harness") }}</FieldLegend
                >
                <FieldGroup>
                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-interactive-answers-setting">
                        {{ t("preferences.interactiveAnswers") }}
                      </FieldTitle>
                      <FieldDescription
                        id="pine-interactive-answers-description"
                      >
                        {{ t("preferences.interactiveAnswersDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      v-model="profileDraft.interactiveAnswersEnabled"
                      data-testid="pine-interactive-answers-toggle"
                      :disabled="!hasHydratedProfile"
                      aria-labelledby="pine-interactive-answers-setting"
                      aria-describedby="pine-interactive-answers-description"
                    />
                  </Field>
                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-interim-answers-setting">
                        {{ t("preferences.interimAnswers") }}
                      </FieldTitle>
                      <FieldDescription id="pine-interim-answers-description">
                        {{ t("preferences.interimAnswersDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      v-model="profileDraft.interimAnswersEnabled"
                      data-testid="pine-interim-answers-toggle"
                      :disabled="!hasHydratedProfile"
                      aria-labelledby="pine-interim-answers-setting"
                      aria-describedby="pine-interim-answers-description"
                    />
                  </Field>
                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-reply-suggestions-setting">
                        {{ t("preferences.replySuggestions") }}
                      </FieldTitle>
                      <FieldDescription id="pine-reply-suggestions-description">
                        {{ t("preferences.replySuggestionsDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-reply-suggestions-toggle"
                      :model-value="appearanceStore.replySuggestions"
                      aria-labelledby="pine-reply-suggestions-setting"
                      aria-describedby="pine-reply-suggestions-description"
                      @update:model-value="appearanceStore.setReplySuggestions"
                    />
                  </Field>
                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-reply-suggestion-style-setting">
                        {{ t("preferences.replySuggestionStyle") }}
                      </FieldTitle>
                      <FieldDescription
                        id="pine-reply-suggestion-style-description"
                      >
                        {{ t("preferences.replySuggestionStyleDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-reply-suggestion-style-toggle"
                      :model-value="appearanceStore.replySuggestionStyle"
                      :disabled="!appearanceStore.replySuggestions"
                      aria-labelledby="pine-reply-suggestion-style-setting"
                      aria-describedby="pine-reply-suggestion-style-description"
                      @update:model-value="
                        appearanceStore.setReplySuggestionStyle
                      "
                    />
                  </Field>
                  <MemoryEnabledSetting
                    :key="`memory-${syncStore.appliedRevision}`"
                    @manage-memory="openMemoryManager"
                  />
                  <Field orientation="horizontal">
                    <div class="flex min-w-0 flex-1 flex-col gap-1">
                      <FieldTitle id="pine-approximate-location-setting">
                        {{ t("preferences.approximateLocation") }}
                      </FieldTitle>
                      <FieldDescription>
                        {{ t("preferences.approximateLocationDescription") }}
                      </FieldDescription>
                    </div>
                    <Switch
                      data-testid="pine-approximate-location-toggle"
                      :model-value="approximateLocationEnabled"
                      :disabled="
                        isLoadingApproximateLocation ||
                        isSavingApproximateLocation
                      "
                      aria-labelledby="pine-approximate-location-setting"
                      @update:model-value="updateApproximateLocation"
                    />
                  </Field>
                  <AutoApprovalSettings />

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 items-baseline gap-2">
                      <FieldTitle id="pine-context-compaction-strategy-setting">
                        {{ t("preferences.contextCompactionStrategy") }}
                      </FieldTitle>
                      <HelpHint
                        :label="t('preferences.contextCompactionStrategyHelp')"
                        :guide="{ topic: 'compaction-strategy' }"
                      >
                        {{
                          t("preferences.contextCompactionStrategyDescription")
                        }}
                      </HelpHint>
                    </div>
                    <Select
                      :model-value="contextCompactionStrategy"
                      :disabled="isSavingContextCompactionStrategy"
                      @update:model-value="updateContextCompactionStrategy"
                    >
                      <SelectTrigger
                        class="w-fit"
                        aria-labelledby="pine-context-compaction-strategy-setting"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="passive">
                            {{ t("preferences.contextCompactionPassive") }}
                          </SelectItem>
                          <SelectItem value="recommended">
                            {{ t("preferences.contextCompactionRecommended") }}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field orientation="responsive">
                    <div class="flex min-w-0 flex-1 items-baseline gap-2">
                      <FieldTitle id="pine-context-compaction-route-setting">
                        {{ t("preferences.contextCompactionRoute") }}
                      </FieldTitle>
                      <HelpHint
                        :label="t('preferences.contextCompactionRouteHelp')"
                        :guide="{ topic: 'compaction-method' }"
                      >
                        {{ t("preferences.contextCompactionRouteDescription") }}
                      </HelpHint>
                    </div>
                    <Select
                      :model-value="contextCompactionRoute"
                      :disabled="isSavingContextCompactionRoute"
                      @update:model-value="updateContextCompactionRoute"
                    >
                      <SelectTrigger
                        class="w-fit"
                        aria-labelledby="pine-context-compaction-route-setting"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="model">
                            {{ t("preferences.contextCompactionRouteModel") }}
                          </SelectItem>
                          <SelectItem value="semantic">
                            {{
                              t("preferences.contextCompactionRouteSemantic")
                            }}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>
              </FieldSet>

              <FieldSeparator />

              <FieldSet>
                <FieldLegend
                  variant="label"
                  class="text-xs text-muted-foreground"
                  >{{ t("preferences.groups.tools") }}</FieldLegend
                >
                <FieldDescription>
                  {{ t("preferences.toolGroups.description") }}
                </FieldDescription>
                <FieldGroup>
                  <ToolGroupSettings
                    :key="`tools-${syncStore.appliedRevision}`"
                  >
                    <template #media-description>
                      <I18nT
                        keypath="preferences.toolGroups.media.description"
                        scope="global"
                      >
                        <template #link>
                          <SettingsLink
                            data-testid="pine-media-models-link"
                            @click="showSection('models')"
                            >{{
                              t("preferences.sections.models")
                            }}</SettingsLink
                          >
                        </template>
                      </I18nT>
                    </template>
                    <template #web-status>
                      <span data-testid="pine-web-service-status">
                        {{ webServiceStatusText }}
                      </span>
                    </template>
                    <template #web-action>
                      <Button
                        data-testid="pine-web-service-button"
                        :variant="activeWebService ? 'ghost' : 'outline'"
                        size="sm"
                        class="shrink-0"
                        aria-describedby="pine-tool-group-web-title"
                        @click="openWebServiceDialog"
                      >
                        <ArrowLeftRightIcon
                          v-if="
                            activeWebService || webService.provider === 'octavo'
                          "
                          data-icon="inline-start"
                        /><KeyRoundIcon v-else data-icon="inline-start" />
                        {{
                          activeWebService || webService.provider === "octavo"
                            ? t("preferences.webService.change")
                            : t("preferences.webService.addKey")
                        }}
                      </Button>
                    </template>
                  </ToolGroupSettings>
                </FieldGroup>
              </FieldSet>
            </FieldGroup>
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('personalization')"
            v-bind="sectionProps('personalization')"
          >
            <form
              data-testid="pine-user-profile-form"
              @submit.prevent="flushUserProfileSave"
            >
              <FieldGroup class="gap-5">
                <UserProfileAddressField
                  v-model:nickname="profileDraft.nickname"
                  v-model:pronouns="profileDraft.pronouns"
                  v-model:custom-pronouns="profileDraft.customPronouns"
                  id-prefix="pine-user-profile"
                />

                <Field>
                  <FieldLabel id="pine-user-profile-style-label">
                    {{ t("preferences.userProfileStyleLabel") }}
                  </FieldLabel>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    :spacing="2"
                    class="w-full"
                    :model-value="profileDraft.communicationStyle"
                    aria-labelledby="pine-user-profile-style-label"
                    @update:model-value="updateCommunicationStyle"
                  >
                    <ToggleGroupItem value="calm-professional" class="flex-1">
                      {{ t("preferences.userProfileStyleCalm") }}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="neutral" class="flex-1">
                      {{ t("preferences.userProfileStyleNeutral") }}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="warm-friendly" class="flex-1">
                      {{ t("preferences.userProfileStyleWarm") }}
                    </ToggleGroupItem>
                  </ToggleGroup>

                  <FieldDescription>
                    {{ communicationStyleDescription }}
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel id="pine-user-profile-background-label">
                    {{ t("preferences.userProfileTechLabel") }}
                  </FieldLabel>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    :spacing="2"
                    class="w-full"
                    :model-value="profileDraft.technicalBackground"
                    aria-labelledby="pine-user-profile-background-label"
                    @update:model-value="updateTechnicalBackground"
                  >
                    <ToggleGroupItem value="general-user" class="flex-1">
                      {{ t("preferences.userProfileTechGeneral") }}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="professional-user" class="flex-1">
                      {{ t("preferences.userProfileTechProfessional") }}
                    </ToggleGroupItem>
                  </ToggleGroup>

                  <FieldDescription>
                    {{ technicalBackgroundDescription }}
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel id="pine-user-profile-work-style-label">
                    {{ t("preferences.userProfileWorkStyleLabel") }}
                  </FieldLabel>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    :spacing="2"
                    class="w-full"
                    :model-value="profileDraft.workStyle"
                    aria-labelledby="pine-user-profile-work-style-label"
                    data-testid="pine-user-profile-work-style"
                    @update:model-value="updateWorkStyle"
                  >
                    <ToggleGroupItem value="takeover" class="flex-1">
                      {{ t("preferences.userProfileWorkStyleTakeover") }}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="collaborate" class="flex-1">
                      {{ t("preferences.userProfileWorkStyleCollaborate") }}
                    </ToggleGroupItem>
                  </ToggleGroup>

                  <FieldDescription>
                    {{ workStyleDescription }}
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel for="pine-user-profile-details">
                    {{ t("preferences.userProfileDetailsLabel") }}
                  </FieldLabel>
                  <Textarea
                    id="pine-user-profile-details"
                    v-model="profileDraft.personalDetails"
                    maxlength="10000"
                    rows="4"
                    :placeholder="
                      t('preferences.userProfileDetailsPlaceholder')
                    "
                  />
                  <FieldDescription>
                    {{ t("preferences.userProfileDetailsDescription") }}
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel for="pine-user-profile-instructions">
                    {{ t("preferences.userProfileInstructionsLabel") }}
                  </FieldLabel>
                  <Textarea
                    id="pine-user-profile-instructions"
                    v-model="profileDraft.customInstructions"
                    maxlength="20000"
                    rows="6"
                    :placeholder="
                      t('preferences.userProfileInstructionsPlaceholder')
                    "
                  />
                  <FieldDescription>
                    {{ t("preferences.userProfileInstructionsDescription") }}
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </form>
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('projects')"
            v-bind="sectionProps('projects')"
          >
            <ProjectManagementSettings />
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('octavo')"
            v-bind="sectionProps('octavo')"
          >
            <OctavoSettings />
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('sync')"
            v-bind="sectionProps('sync')"
          >
            <SyncSettings />
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('remote')"
            v-bind="sectionProps('remote')"
          >
            <RemoteKeepAwakeSettings v-if="hasRemoteKeepAwake" />
            <FieldSeparator v-if="hasRemoteKeepAwake" class="my-6" />
            <RelayRemoteSettings v-if="hasRelayRemote" />
            <FieldSeparator v-if="hasRelayRemote" class="my-6" />
            <RemoteControlSettings />
            <FieldSeparator v-if="hasWeChatRemote" class="my-6" />
            <WeChatRemoteSettings v-if="hasWeChatRemote" />
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('users')"
            v-bind="sectionProps('users')"
          >
            <UsersSettings />
          </SettingsSection>
          <SettingsSection
            v-if="isInPage('about')"
            v-bind="sectionProps('about')"
          >
            <AboutSettings />
          </SettingsSection>
        </ScrollArea>
      </div>
    </DialogContent>
  </Dialog>

  <Dialog v-model:open="isWebServiceDialogOpen">
    <DialogContent class="sm:max-w-md">
      <form @submit.prevent="saveWebService">
        <DialogHeader>
          <DialogTitle>
            {{ t("preferences.webService.dialogTitle") }}
          </DialogTitle>
        </DialogHeader>

        <FieldGroup class="py-4">
          <Field>
            <FieldTitle id="pine-web-service-provider">
              {{ t("preferences.webService.service") }}
            </FieldTitle>
            <Select
              :model-value="webProvider"
              :disabled="isSavingWebService"
              @update:model-value="selectWebProvider"
            >
              <SelectTrigger
                class="w-fit"
                aria-labelledby="pine-web-service-provider"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem
                    v-for="id in webServiceIds"
                    :key="id"
                    :value="id"
                    :disabled="id === 'octavo' && !accountStore.isSignedIn"
                    :data-testid="`pine-web-provider-${id}`"
                  >
                    {{ webServiceName(id) }}
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <FieldDescription
              v-if="accountStore.isAvailable && !accountStore.isSignedIn"
              data-testid="pine-web-octavo-sign-in"
            >
              {{ t("preferences.webService.signInForOctavo") }}
            </FieldDescription>
            <FieldDescription v-else-if="webProvider === 'octavo'">
              {{ t("preferences.webService.octavoAllowance") }}
            </FieldDescription>
          </Field>
          <Field v-if="webProvider !== 'octavo'">
            <FieldLabel for="pine-web-service-key">
              {{ t("preferences.webService.apiKey") }}
            </FieldLabel>
            <Input
              id="pine-web-service-key"
              v-model="webApiKey"
              type="password"
              autocomplete="new-password"
              aria-describedby="pine-web-service-key-description"
              :placeholder="
                webService.configured[webProvider]
                  ? t('preferences.webService.keepKey')
                  : t('preferences.webService.enterKey', {
                      service: WEB_PROVIDERS[webProvider].name,
                    })
              "
              :disabled="isSavingWebService"
            />
            <FieldDescription id="pine-web-service-key-description">
              {{
                t("preferences.webService.keySource", {
                  site: WEB_PROVIDERS[webProvider].site,
                })
              }}
            </FieldDescription>
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            :disabled="isSavingWebService"
            @click="isWebServiceDialogOpen = false"
          >
            {{ t("common.cancel") }}
          </Button>
          <Button type="submit" :disabled="!canSaveWebService">
            {{ isSavingWebService ? t("common.saving") : t("common.save") }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>

  <ModelPickerDialog
    v-model:open="isDefaultModelPickerOpen"
    purpose="default"
  />
  <ModelPickerDialog
    v-model:open="isUtilityModelPickerOpen"
    purpose="utility"
  />
  <ModelPickerDialog
    v-model:open="isApprovalModelPickerOpen"
    purpose="approval"
  />
  <ModelPickerDialog
    v-model:open="isPromptRewriteModelPickerOpen"
    purpose="promptRewrite"
  />
  <ModelPickerDialog
    v-model:open="isLiveTranslationModelPickerOpen"
    purpose="liveTranslation"
  />

  <ModelPickerDialog
    v-model:open="isImageModelPickerOpen"
    purpose="image"
    :initial-view="imageModelPickerView"
  />
  <ModelPickerDialog
    v-model:open="isVideoModelPickerOpen"
    purpose="video"
    :initial-view="videoModelPickerView"
  />
</template>

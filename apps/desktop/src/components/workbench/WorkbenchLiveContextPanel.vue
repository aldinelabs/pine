<script setup lang="ts">
import {
  CircleAlertIcon,
  LaptopIcon,
  LanguagesIcon,
  MessageSquareTextIcon,
  MicOffIcon,
  RadioIcon,
  SquareIcon,
  Volume2Icon,
} from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { errorReason, handleError } from "@/app/errors/errorHandler";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import LiveContextNotice from "@/components/workbench/LiveContextNotice.vue";
import LiveContextSetup from "@/components/workbench/LiveContextSetup.vue";
import LiveContextStatusBar from "@/components/workbench/LiveContextStatusBar.vue";
import LiveContextTranscript from "@/components/workbench/LiveContextTranscript.vue";
import { useAldineSignIn } from "@/composables/useAldineSignIn";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useLiveContextTarget } from "@/composables/useLiveContextTarget";
import {
  LIVE_CONTEXT_LOCALES,
  LIVE_CONTEXT_TRANSLATION_LANGUAGES,
  sameWrittenLanguage,
  type LiveContextEngine,
  type LiveContextError,
  type LiveContextSource,
  type LiveContextSpeakerKey,
} from "@/shared/liveContext";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useLiveContextStore } from "@/stores/liveContext";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";

/**
 * Live Context for the active session: start, pause, or stop transcribing
 * the microphone and system audio, and follow the transcript. The capture is
 * app-wide, so another session's capture shows here as busy. On a new
 * session's page, Start first creates the conversation it captures into.
 */
const { t, locale: uiLocale } = useI18n();
const liveContext = useLiveContextStore();
const sessionStore = useSessionStore();
const projectStore = useProjectStore();
const tabNavigation = useContentTabNavigation();
const contentTabsStore = useContentTabsStore();

const sources = ref<LiveContextSource[]>(["mic", "system"]);
/** The last capture's language, else the one Pine's interface speaks. */
const locale = ref<string>(
  liveContext.status.locale ??
    LIVE_CONTEXT_LOCALES.find((option) => option === uiLocale.value) ??
    LIVE_CONTEXT_LOCALES.find((option) =>
      option.startsWith(uiLocale.value.slice(0, 2)),
    ) ??
    "en-US",
);
const isBusy = ref(false);

const target = useLiveContextTarget();
/** The new-session tab in front, which Start turns into a conversation. */
const draftTab = computed(() => {
  const tab = tabNavigation.activeSessionTab.value;
  return !target.value && tab?.state === "draft" ? tab : undefined;
});
const status = computed(() => liveContext.status);
const isHere = computed(
  () =>
    liveContext.isCapturing &&
    status.value.sessionId === target.value?.sessionId,
);
const isElsewhere = computed(() => liveContext.isCapturing && !isHere.value);
const segments = computed(() =>
  target.value ? liveContext.segmentsOf(target.value.sessionId) : [],
);
const pending = computed(() =>
  target.value ? liveContext.volatileOf(target.value.sessionId) : [],
);
const speakers = computed(() =>
  target.value
    ? liveContext.speakersOf(target.value.sessionId)
    : { names: {}, merges: {} },
);

/** What the transcript shows while this conversation captures. */
const capture = computed(() => {
  if (!isHere.value) return undefined;
  if (status.value.state === "listening") return "listening";
  if (status.value.state === "paused") return "paused";
  return "starting";
});

/** The capturing conversation, when it is another one. */
const elsewhereSession = computed(() =>
  isElsewhere.value
    ? sessionStore.allRecentSessions.find(
        (session) => session.id === status.value.sessionId,
      )
    : undefined,
);

function showElsewhere(): void {
  const session = elsewhereSession.value;
  if (session) tabNavigation.openSession(session, session.projectId);
}

const account = useAldineAccountStore();
const signIn = useAldineSignIn();
const engine = computed({
  get: () => liveContext.engine,
  set: (value: LiveContextEngine) => (liveContext.engine = value),
});
/** Who transcribes: the capture here, else the next one. */
const engineHere = computed(
  () => (isHere.value && status.value.engine) || engine.value,
);

/** The language to translate into: the user's choice, else Pine's own. */
const translateTo = computed({
  get: () =>
    liveContext.translation.language ??
    LIVE_CONTEXT_TRANSLATION_LANGUAGES.find(
      (option) => option === uiLocale.value,
    ) ??
    LIVE_CONTEXT_TRANSLATION_LANGUAGES.find((option) =>
      option.startsWith(uiLocale.value.slice(0, 2)),
    ) ??
    "en-US",
  set: (value: string) => {
    liveContext.translation = { ...liveContext.translation, language: value };
  },
});
/** The language a capture would translate into, unless it is the one spoken. */
const translationLanguage = computed(() => {
  if (!liveContext.translation.enabled) return undefined;
  const spoken = (isHere.value && status.value.locale) || locale.value;
  // Octavo hears which language it is; main leaves out what needs no
  // translation.
  return engineHere.value === "device" &&
    sameWrittenLanguage(spoken, translateTo.value)
    ? undefined
    : translateTo.value;
});
const translate = computed({
  get: () => liveContext.translation.enabled,
  set: (enabled: boolean) => {
    liveContext.translation = { ...liveContext.translation, enabled };
    // A capture here starts or stops translating at once.
    const next = target.value;
    if (next && isHere.value)
      void run(() =>
        liveContext.setTranslation(next, translationLanguage.value ?? null),
      );
  },
});
const translateLabel = computed(() => {
  const language =
    new Intl.DisplayNames([uiLocale.value], {
      type: "language",
      style: "short",
    }).of(translateTo.value) ?? translateTo.value;
  const label = t("project.workbench.liveContext.translation.toggle", {
    language,
  });
  // The capture's own language: say why nothing is translated.
  const spoken = status.value.locale ?? locale.value;
  return engineHere.value === "device" &&
    sameWrittenLanguage(spoken, translateTo.value)
    ? `${label}\n${t("project.workbench.liveContext.translation.sameLanguage", { language })}`
    : label;
});
const translations = computed(() =>
  target.value && liveContext.translation.enabled
    ? liveContext.translationsOf(target.value.sessionId, translateTo.value)
    : undefined,
);
const translationPending = computed(() =>
  target.value && translations.value
    ? liveContext.pendingTranslationsOf(target.value.sessionId)
    : undefined,
);

// The transcript loads once per conversation shown.
const loadingSessionId = ref<string>();
watch(
  target,
  (next) => {
    if (!next) return;
    loadingSessionId.value = next.sessionId;
    void liveContext
      .load(next)
      .catch((error: unknown) =>
        handleError(error, {
          id: "live-context.load",
          title: t("project.workbench.liveContext.loadFailed"),
        }),
      )
      .finally(() => {
        if (loadingSessionId.value === next.sessionId)
          loadingSessionId.value = undefined;
      });
  },
  { immediate: true },
);
const loading = computed(
  () =>
    target.value !== undefined &&
    loadingSessionId.value === target.value.sessionId,
);

async function run(action: () => Promise<void>): Promise<void> {
  if (isBusy.value) return;
  isBusy.value = true;
  try {
    await action();
  } catch (error) {
    // The reason goes under the title, so a failure never hides its cause.
    handleError(error, {
      id: "live-context.action",
      title: t("project.workbench.liveContext.actionFailed"),
      description: errorReason(error),
    });
  } finally {
    isBusy.value = false;
  }
}

function start(): void {
  if (sources.value.length === 0) return;
  dismissedError.value = undefined;
  const next = target.value;
  if (next) {
    void run(() =>
      liveContext.start(
        next,
        sources.value,
        locale.value,
        translationLanguage.value,
      ),
    );
    return;
  }
  const draft = draftTab.value;
  if (draft) void run(() => startInNewSession(draft.id, draft.projectId));
}

/**
 * Create the conversation the way the composer's first message does, show
 * it in the draft's tab, then capture into it. A failed creation leaves the
 * draft as it was and starts nothing.
 */
async function startInNewSession(
  tabId: string,
  projectId: string,
): Promise<void> {
  await projectStore.ensureOpen(projectId);
  // The approval mode the draft's composer would send its first message with.
  const session = await sessionStore.createLiveContextSession(
    projectId,
    contentTabsStore.draftApprovalModeFor(tabId),
  );
  tabNavigation.bindSession(tabId, session);
  await liveContext.start(
    { projectId, sessionId: session.id },
    sources.value,
    locale.value,
    translationLanguage.value,
  );
}

function rename(speaker: LiveContextSpeakerKey, name: string): void {
  const next = target.value;
  if (next) void run(() => liveContext.renameSpeaker(next, speaker, name));
}

function merge(from: LiveContextSpeakerKey, into: LiveContextSpeakerKey): void {
  const next = target.value;
  if (next) void run(() => liveContext.mergeSpeakers(next, from, into));
}

function openSettings(source: LiveContextSource): void {
  void run(() => liveContext.openPrivacySettings(source));
}

// The last error, until the user dismisses it or starts again.
const dismissedError = ref<LiveContextError>();
const error = computed(() => {
  const last = status.value.lastError;
  if (!last) return undefined;
  if (!isHere.value && liveContext.isCapturing) return undefined;
  // Compared by content: each status update is a new object.
  const dismissed = dismissedError.value;
  if (
    dismissed &&
    dismissed.code === last.code &&
    dismissed.message === last.message
  )
    return undefined;
  return last;
});
/** The error, as a notice: a permission to grant, or what went wrong. */
const errorNotice = computed(() => {
  const last = error.value;
  if (!last) return undefined;
  const key = "project.workbench.liveContext.error";
  if (last.code === "permission_denied")
    return {
      kind: "permission" as const,
      source: last.source ?? "mic",
      icon: MicOffIcon,
      title: t(`${key}.permission.${last.source ?? "mic"}.title`),
      description: t(`${key}.permission.${last.source ?? "mic"}.description`),
    };
  const known = ["unsupported_locale", "assets_failed"].includes(last.code)
    ? last.code
    : "generic";
  return {
    kind: "error" as const,
    source: last.code === "capture_failed" ? last.source : undefined,
    icon: CircleAlertIcon,
    title: t(`${key}.${known}`),
    description: last.message,
  };
});

/** Why this Mac transcribes for Octavo, while it does. */
const fallback = computed(() => {
  const current = isHere.value ? status.value.fallback : undefined;
  if (!current) return undefined;
  const key = "project.workbench.liveContext.fallback";
  const resetsAt = current.resetsAt ? new Date(current.resetsAt) : undefined;
  if (
    current.reason === "usage_limit" &&
    resetsAt &&
    !Number.isNaN(resetsAt.getTime())
  )
    return t(`${key}.usage_limit_until`, {
      time: resetsAt.toLocaleString(uiLocale.value, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    });
  return t(`${key}.${current.reason}`);
});

function dismissError(): void {
  dismissedError.value = status.value.lastError;
}

function languageName(code: string): string {
  return (
    new Intl.DisplayNames([uiLocale.value], { type: "language" }).of(code) ??
    code
  );
}

/** Another language people seem to speak in this capture, until closed. */
const localeSuggestion = computed(() => {
  const here = target.value;
  const suggested =
    here && isHere.value
      ? liveContext.localeSuggestionOf(here.sessionId)
      : undefined;
  if (!suggested) return undefined;
  const current = status.value.locale ?? locale.value;
  return {
    locale: suggested,
    language: languageName(suggested),
    current: languageName(current),
  };
});

function dismissLocaleSuggestion(): void {
  const here = target.value;
  if (here) liveContext.dismissLocaleSuggestion(here.sessionId);
}

/**
 * Listens again in the suggested language: the capture restarts with the
 * same sources and goes on in the same transcript.
 */
function switchLocale(next: string): void {
  const here = target.value;
  if (!here) return;
  liveContext.dismissLocaleSuggestion(here.sessionId);
  locale.value = next;
  void run(async () => {
    await liveContext.stop();
    await liveContext.start(
      here,
      sources.value,
      next,
      translationLanguage.value,
    );
  });
}

// Translation stopping is a side note: transcription goes on.
const dismissedTranslationError = ref<string>();
const translationError = computed(() => {
  const error = isHere.value ? status.value.translation?.error : undefined;
  return error && error !== dismissedTranslationError.value ? error : undefined;
});
watch(
  () => status.value.translation?.error,
  (error) => {
    if (!error) dismissedTranslationError.value = undefined;
  },
);
</script>

<template>
  <div
    class="flex h-full min-h-0 flex-col [--live-context-text-inset:calc(0.75rem+1px)]"
    data-testid="workbench-live-context"
  >
    <Empty
      v-if="!liveContext.available"
      class="flex-1 border-0 px-(--workbench-inset)"
      data-testid="live-context-unavailable"
    >
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MicOffIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyDescription>
          {{
            t(
              `project.workbench.liveContext.unavailable.${status.unavailableReason ?? "platform"}`,
            )
          }}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
    <Empty
      v-else-if="!target && !draftTab"
      class="flex-1 border-0 px-(--workbench-inset)"
      data-testid="live-context-no-session"
    >
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MessageSquareTextIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyDescription>
          {{ t("project.workbench.liveContext.noSession") }}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
    <template v-else>
      <LiveContextTranscript
        :key="target?.sessionId ?? 'draft'"
        :segments="segments"
        :pending="pending"
        :speakers="speakers"
        :capture="capture"
        :engine="engineHere"
        :loading="loading"
        :translations="translations"
        :translation-pending="translationPending"
        @rename="rename"
        @merge="merge"
      />
      <!-- Like the composer: the controls stay at the foot of the card,
           below a long transcript, with any notice right above them. -->
      <div
        class="flex shrink-0 flex-col gap-2 px-(--workbench-inset) pt-2 pb-(--workbench-inset)"
        data-testid="live-context-controls"
      >
        <LiveContextNotice
          v-if="errorNotice"
          :icon="errorNotice.icon"
          :title="errorNotice.title"
          :description="errorNotice.description"
          tone="destructive"
          :dismiss-label="t('project.workbench.liveContext.dismiss')"
          data-testid="live-context-error"
          :data-code="error?.code"
          @dismiss="dismissError"
        >
          <template v-if="errorNotice.source" #actions>
            <Button
              size="xs"
              variant="outline"
              data-testid="live-context-open-settings"
              @click="openSettings(errorNotice.source)"
            >
              {{ t("project.workbench.liveContext.openSettings") }}
            </Button>
          </template>
        </LiveContextNotice>
        <LiveContextNotice
          v-if="translationError"
          :icon="LanguagesIcon"
          icon-tone="warning"
          :title="
            t(
              `project.workbench.liveContext.translation.error.${translationError}.title`,
            )
          "
          :description="
            t(
              `project.workbench.liveContext.translation.error.${translationError}.description`,
            )
          "
          :dismiss-label="t('project.workbench.liveContext.dismiss')"
          data-testid="live-context-translation-error"
          :data-code="translationError"
          @dismiss="dismissedTranslationError = translationError"
        />
        <LiveContextNotice
          v-if="isHere && status.systemSilent"
          :icon="Volume2Icon"
          tone="warning"
          :title="t('project.workbench.liveContext.systemSilent.title')"
          :description="
            t('project.workbench.liveContext.systemSilent.description')
          "
          data-testid="live-context-system-silent"
        >
          <template #actions>
            <Button
              size="xs"
              variant="outline"
              data-testid="live-context-open-settings"
              @click="openSettings('system')"
            >
              {{ t("project.workbench.liveContext.openSettings") }}
            </Button>
          </template>
        </LiveContextNotice>
        <LiveContextNotice
          v-if="localeSuggestion"
          :icon="LanguagesIcon"
          icon-tone="warning"
          :title="
            t('project.workbench.liveContext.languageMismatch.title', {
              language: localeSuggestion.language,
            })
          "
          :description="
            t('project.workbench.liveContext.languageMismatch.description', {
              language: localeSuggestion.language,
              current: localeSuggestion.current,
            })
          "
          :dismiss-label="t('project.workbench.liveContext.dismiss')"
          data-testid="live-context-language-mismatch"
          :data-locale="localeSuggestion.locale"
          @dismiss="dismissLocaleSuggestion"
        >
          <template #actions>
            <Button
              size="xs"
              variant="outline"
              :disabled="isBusy"
              data-testid="live-context-switch-locale"
              @click="switchLocale(localeSuggestion.locale)"
            >
              {{
                t("project.workbench.liveContext.languageMismatch.action", {
                  language: localeSuggestion.language,
                })
              }}
            </Button>
          </template>
        </LiveContextNotice>
        <!-- The capture goes on, so this stays calm: an amber icon. -->
        <LiveContextNotice
          v-if="fallback"
          :icon="LaptopIcon"
          icon-tone="warning"
          :title="t('project.workbench.liveContext.fallback.title')"
          :description="fallback"
          data-testid="live-context-fallback"
          :data-reason="status.fallback?.reason"
        />
        <LiveContextNotice
          v-if="isElsewhere"
          :icon="RadioIcon"
          :title="t('project.workbench.liveContext.elsewhere')"
          :description="elsewhereSession?.name || undefined"
          data-testid="live-context-elsewhere"
        >
          <template #actions>
            <Button
              v-if="elsewhereSession"
              size="xs"
              variant="outline"
              @click="showElsewhere"
            >
              {{ t("project.workbench.liveContext.showElsewhere") }}
            </Button>
            <Button
              size="xs"
              variant="outline"
              :disabled="isBusy"
              data-testid="live-context-stop"
              @click="run(liveContext.stop)"
            >
              <SquareIcon
                data-icon="inline-start"
                class="size-3 fill-current"
                aria-hidden="true"
              />
              {{ t("project.workbench.liveContext.stop") }}
            </Button>
          </template>
        </LiveContextNotice>
        <LiveContextStatusBar
          v-else-if="isHere"
          :status="status"
          :elapsed-at="liveContext.elapsedAt"
          :levels="liveContext.levelHistory"
          :busy="isBusy"
          v-model:translate="translate"
          :translate-label="translateLabel"
          @pause="run(liveContext.pause)"
          @resume="run(liveContext.resume)"
          @stop="run(liveContext.stop)"
        />
        <LiveContextSetup
          v-else
          v-model:sources="sources"
          v-model:locale="locale"
          v-model:engine="engine"
          v-model:translate="translate"
          v-model:translate-to="translateTo"
          :signed-in="account.isSignedIn"
          :can-sign-in="account.isAvailable"
          :continues="segments.length > 0"
          :disabled="isBusy"
          @start="start"
          @sign-in="signIn"
        />
      </div>
    </template>
  </div>
</template>

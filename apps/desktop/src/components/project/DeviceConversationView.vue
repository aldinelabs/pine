<script setup lang="ts">
import { useEventListener, useWindowFocus } from "@vueuse/core";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { handleError } from "@/app/errors/errorHandler";
import { deviceWindowTexts } from "@/components/devices/deviceWindowTexts";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { deviceIcon, useDeviceProblem } from "@/composables/useEnvironments";
import { usePlanFeature } from "@/composables/usePlanFeature";
import {
  DEVICE_FRAME_ALLOW,
  DEVICE_FRAME_SANDBOX,
} from "@/shared/deviceConversations";
import {
  deviceFrameAddress,
  isWindowShortcut,
  parseFrameMessage,
  toFrameEnvelope,
  type DeviceFrameMessage,
  type DeviceFrameRect,
  type DeviceFrameSettings,
  type DeviceFrameTarget,
  type DeviceHostMessage,
} from "@/shared/deviceFrame";
import { cloudConnection } from "@/shared/pineCloud";
import type { PineAttachment } from "@/shared/attachments";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAppearanceStore } from "@/stores/appearance";
import {
  useContentTabsStore,
  type DeviceContentTab,
} from "@/stores/contentTabs";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";
import { useDeviceLinksStore } from "@/stores/deviceLinks";
import { useDeviceOpeningStore } from "@/stores/deviceOpening";
import { useProjectStore } from "@/stores/project";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import DeviceEnvironmentMenu from "./DeviceEnvironmentMenu.vue";

/**
 * A conversation on another device. Its own Pine shows it, in a frame; this
 * window connects to the device and says what stands in the way until then.
 */
const props = defineProps<{ tab: DeviceContentTab; active: boolean }>();

/** A page that says nothing for this long will not. */
const ANSWER_TIMEOUT_MS = 30_000;

const { t, locale } = useI18n();
const store = useDeviceConversationsStore();
const contentTabs = useContentTabsStore();
const openings = useDeviceOpeningStore();
const appearance = useAppearanceStore();
const projectStore = useProjectStore();
const deviceLinks = useDeviceLinksStore();
const accountSync = useAccountSyncStore();
const deviceProblem = useDeviceProblem();
useSessionMovesStore().listen();

const { id: tabId } = props.tab;
const { id: deviceId } = props.tab.device;
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const device = computed(() => store.deviceById(deviceId));
const isCloud = props.tab.device.kind === "cloud";
const neededCloud = usePlanFeature("pineCloud");
/** Pine Cloud is there only once its machine runs. */
const connection = computed(
  () =>
    device.value &&
    cloudConnection(device.value.connection, device.value.cloud),
);
const deviceName = computed(() =>
  isCloud
    ? t("environments.cloud")
    : (device.value?.name ?? props.tab.device.name),
);

/** The device answers a tab's page only once it knows of the tab. */
const isHeld = ref(false);
/** What the page is to show; it loads once this is known. */
const target = shallowRef<DeviceFrameTarget>();
/** The page asked for its settings, so it hears of changes from then on. */
const isListening = ref(false);
/** The page showed the conversation, and stays whatever happens after. */
const isShowing = ref(false);
const isSilent = ref(false);
const attempt = ref(0);
/** The device could not be asked at all, or did not take the draft. */
const problem = ref<string>();
const isSending = ref(false);
let isGone = false;

const address = computed(() =>
  target.value && device.value
    ? deviceFrameAddress(device.value.origin)
    : undefined,
);

async function hold(): Promise<void> {
  problem.value = undefined;
  try {
    await store.hold(deviceId, tabId);
    // The tab closed while the device was being asked.
    if (isGone) store.release(tabId);
    isHeld.value = true;
  } catch {
    problem.value = deviceProblem("offline", deviceName.value, isCloud);
  }
}
onMounted(hold);
onBeforeUnmount(() => {
  isGone = true;
  store.release(tabId);
  store.frames.delete(tabId);
});

/** Hands the draft to the device; what it was stays here until it has it. */
async function sendDraft(): Promise<void> {
  const api = window.pine?.sessionMoves;
  if (!api || isSending.value) return;
  isSending.value = true;
  try {
    // The bridge takes no reactive objects, at any depth.
    const attachments = JSON.parse(
      JSON.stringify(contentTabs.attachmentsFor(tabId)),
    ) as PineAttachment[];
    const sent = await api
      .sendDraft({
        deviceId,
        projectId: props.tab.projectId,
        approvalMode: contentTabs.draftApprovalModeFor(tabId),
        text: openings.textOf(tabId),
        attachments,
      })
      .catch(() => ({ ok: false as const, problem: "failed" as const }));
    if (isGone) return;
    if (!sent.ok) {
      problem.value =
        sent.problem === "failed"
          ? t("environments.deviceTab.draftFailed")
          : deviceProblem(sent.problem, deviceName.value, isCloud);
      return;
    }
    openings.takeText(tabId);
    contentTabs.setAttachments(tabId, []);
    contentTabs.setQuotes(tabId, []);
    target.value = { kind: "draft", opening: sent.opening };
    if (sent.left.length > 0)
      toast.warning(t("environments.attachmentsLeft"), {
        description: sent.left.join(", "),
      });
  } finally {
    isSending.value = false;
  }
}

/** Where on the device the conversation is; a move tells it only later. */
const deviceProjectId = computed(
  () =>
    props.tab.deviceProjectId ??
    device.value?.conversations.find(
      ({ sessionId }) => sessionId === props.tab.sessionId,
    )?.projectId,
);
const isAwaited = computed(
  () => !!props.tab.sessionId && !deviceProjectId.value,
);

watch(
  [
    () => connection.value?.state,
    () => device.value?.canEmbed,
    deviceProjectId,
    problem,
    isHeld,
  ],
  () => {
    if (
      !isHeld.value ||
      target.value ||
      problem.value ||
      connection.value?.state !== "connected" ||
      device.value?.canEmbed !== "yes"
    )
      return;
    const { sessionId } = props.tab;
    if (!sessionId) void sendDraft();
    else if (deviceProjectId.value)
      target.value = {
        kind: "session",
        projectId: deviceProjectId.value,
        sessionId,
      };
  },
  { immediate: true },
);

let answerTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  [address, isShowing, attempt, () => connection.value?.state],
  ([source, shows, , state]) => {
    clearTimeout(answerTimer);
    if (!source || shows || state !== "connected") return;
    answerTimer = setTimeout(() => (isSilent.value = true), ANSWER_TIMEOUT_MS);
  },
  { immediate: true },
);
onBeforeUnmount(() => clearTimeout(answerTimer));

function tryAgain(): void {
  if (isSilent.value) {
    isSilent.value = false;
    isListening.value = false;
    attempt.value += 1;
  } else if (problem.value) void hold();
  else store.retry(deviceId);
}

async function openWindow(): Promise<void> {
  try {
    await deviceLinks.open({
      id: deviceId,
      name: deviceName.value,
      texts: deviceWindowTexts(
        t,
        locale.value,
        isCloud,
        neededCloud.value?.notice,
      ),
    });
  } catch (error) {
    handleError(error, {
      id: "device-links.open",
      title: t("deviceLinks.errors.open"),
    });
  }
}

const isWindowFocused = useWindowFocus();
const settings = computed<DeviceFrameSettings>(() => {
  const ofProject = projectStore.activeProject?.projectColorTheme;
  return {
    colorScheme: appearance.colorScheme,
    colorTheme:
      ofProject && ofProject !== "default"
        ? ofProject
        : appearance.pineColorTheme,
    locale: locale.value,
    fontSize: appearance.fontSize,
    isShown: props.active,
    isFocused: isWindowFocused.value,
    device: { name: deviceName.value, kind: props.tab.device.kind },
  };
});

function tell(message: DeviceHostMessage): void {
  if (!device.value) return;
  frame.value?.contentWindow?.postMessage(
    toFrameEnvelope(message),
    device.value.origin,
  );
}
watch(settings, (next) => {
  if (isListening.value) tell({ type: "settings", settings: next });
});

const menuAnchor = shallowRef<DeviceFrameRect>();
const isMenuOpen = ref(false);
const neverAsks = ref(false);

/** Only the page the person is using may open something in this window. */
const isInUse = (): boolean =>
  props.active && document.activeElement === frame.value;

function receive(message: DeviceFrameMessage): void {
  switch (message.type) {
    case "ready":
      isListening.value = true;
      tell({ type: "settings", settings: settings.value });
      if (target.value) tell({ type: "show", target: target.value });
      return;
    case "state": {
      const { sessionId, projectId, title, isDraftEmpty } = message.state;
      // Something is typed there, so a casual open no longer replaces it.
      if (!isDraftEmpty) contentTabs.keepTab(tabId);
      isShowing.value = true;
      isSilent.value = false;
      store.frames.set(tabId, message.state);
      contentTabs.updateDeviceTab(tabId, {
        sessionId,
        deviceProjectId: projectId,
        label: title,
      });
      // A page that loads again goes on with the conversation, not the draft.
      if (sessionId) target.value = { kind: "session", projectId, sessionId };
      return;
    }
    case "active":
      if (isCloud && isInUse()) store.use(deviceId);
      return;
    case "open-environments": {
      const box = frame.value?.getBoundingClientRect();
      if (!box || !isInUse()) return;
      const { x, y, width, height } = message.anchor;
      menuAnchor.value = { x: box.x + x, y: box.y + y, width, height };
      neverAsks.value = message.neverAsks;
      void nextTick(() => (isMenuOpen.value = true));
      return;
    }
    case "shortcut":
      if (isInUse() && isWindowShortcut(message.shortcut))
        window.dispatchEvent(
          new KeyboardEvent("keydown", {
            ...message.shortcut,
            bubbles: true,
            cancelable: true,
          }),
        );
      return;
    case "open-link":
      if (isInUse()) void window.pine.openExternalUrl(message.url);
  }
}
useEventListener(window, "message", (event: MessageEvent) => {
  if (
    !frame.value ||
    event.source !== frame.value.contentWindow ||
    event.origin !== device.value?.origin
  )
    return;
  const message = parseFrameMessage(event.data);
  if (message) receive(message);
});

// A click in the frame does not reach this page, whose open menus and
// popovers close on one outside of them.
useEventListener(window, "blur", () => {
  if (document.activeElement !== frame.value) return;
  frame.value?.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }),
  );
});

interface Notice {
  title: string;
  description?: string;
  /** Digits to compare on both devices. */
  code?: string;
  isWaiting?: boolean;
  canRetry?: boolean;
  isTooOld?: boolean;
}
const notice = computed<Notice>(() => {
  const name = deviceName.value;
  const state = connection.value;
  const text = (key: string) => ({
    title: t(`deviceLinks.window.${key}.title`),
    description: t(`deviceLinks.window.${key}.description`),
  });
  if (problem.value)
    return {
      title: t("environments.openFailed", { device: name }),
      description: problem.value,
      canRetry: true,
    };
  if (state?.state === "failed")
    return {
      ...text(`problems.${state.problem}`),
      // Refused for the plan, which is what to say then.
      ...(isCloud && state.problem === "not-allowed" && neededCloud.value
        ? { description: neededCloud.value.notice }
        : {}),
      canRetry: true,
    };
  if (state?.state === "confirming")
    return { ...text("confirming"), code: state.code };
  if (device.value?.canEmbed === "no")
    return {
      title: t("environments.deviceTab.tooOldTitle", { device: name }),
      description: t("environments.deviceTab.tooOldDescription"),
      isTooOld: true,
    };
  if (isSilent.value)
    return {
      title: t("environments.openFailed", { device: name }),
      description: t("environments.deviceTab.silent"),
      canRetry: true,
    };
  if (state?.state === "connected" && isAwaited.value)
    return {
      title: t("environments.card.waiting", { device: name }),
      description: t("environments.card.waitingDescription"),
      isWaiting: true,
    };
  if (isCloud && device.value?.cloud && state?.state === "connecting")
    return { ...text("waking"), isWaiting: true };
  return {
    title: t("environments.opening", { device: name }),
    isWaiting: true,
  };
});
interface Interruption {
  text: string;
  action?: { label: string; run: () => void };
}
/** Once shown, the page stays and a line above it says what is wrong. */
const interruption = computed<Interruption | undefined>(() => {
  if (!isShowing.value) return undefined;
  const text = (key: string) =>
    t(`environments.deviceTab.${key}`, { device: deviceName.value });
  const again = { label: t("deviceLinks.retry"), run: tryAgain };
  const reached = device.value?.connection.state;
  if (reached === "failed" || reached === "confirming")
    return { text: text("lost"), action: again };
  if (reached && reached !== "connected") return { text: text("reconnecting") };
  const { state, isLocked } = device.value?.cloud ?? {};
  if (state === "empty") return { text: text("usedUp"), action: again };
  if (state === "failed") return { text: text("notStarted"), action: again };
  if (state === "waking") return { text: text("waking") };
  if (state === "awake" && isLocked)
    return {
      text: text("locked"),
      action: {
        label: t("environments.deviceTab.syncSettings"),
        run: accountSync.openSettings,
      },
    };
  // While it sleeps nothing is wrong: it wakes as soon as it is used.
  return undefined;
});
</script>

<template>
  <div class="relative flex min-h-0 flex-1 flex-col">
    <iframe
      v-if="address"
      :key="attempt"
      ref="frame"
      data-slot="device-frame"
      class="min-h-0 w-full flex-1 border-0"
      :class="!isShowing && 'invisible'"
      :src="address"
      :sandbox="DEVICE_FRAME_SANDBOX"
      :allow="DEVICE_FRAME_ALLOW"
      :title="tab.label || t('project.contentTabs.newSession')"
    />

    <div
      v-if="!isShowing"
      data-slot="device-frame-notice"
      class="absolute inset-0 flex overflow-y-auto bg-background"
    >
      <Empty class="m-auto border-0" role="status">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Spinner v-if="notice.isWaiting" />
            <component :is="deviceIcon(tab.device.kind)" v-else />
          </EmptyMedia>
          <EmptyTitle>{{ notice.title }}</EmptyTitle>
          <EmptyDescription v-if="notice.description">
            {{ notice.description }}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent
          v-if="notice.code || notice.canRetry || notice.isTooOld || tab.draft"
        >
          <span
            v-if="notice.code"
            data-slot="device-frame-code"
            class="text-2xl font-medium tracking-widest tabular-nums"
            >{{ notice.code }}</span
          >
          <div class="flex flex-wrap justify-center gap-2">
            <Button
              v-if="tab.draft"
              variant="outline"
              :disabled="isSending"
              @click="contentTabs.returnDraft(tab.id)"
            >
              {{ t("environments.deviceTab.continueHere") }}
            </Button>
            <Button v-if="notice.canRetry" @click="tryAgain">
              {{ t("deviceLinks.retry") }}
            </Button>
            <Button v-if="notice.isTooOld" @click="openWindow">
              {{ t("environments.deviceTab.openWindow") }}
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    </div>

    <div
      v-if="interruption"
      role="status"
      data-slot="device-frame-interruption"
      class="absolute inset-x-0 top-2 z-10 mx-auto flex h-10 w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border bg-popover px-4 text-sm text-popover-foreground shadow-sm"
      :class="interruption.action && 'pe-1.5'"
    >
      <Spinner v-if="!interruption.action" class="size-4 shrink-0" />
      <span class="truncate">{{ interruption.text }}</span>
      <Button
        v-if="interruption.action"
        variant="secondary"
        size="sm"
        class="shrink-0"
        @click="interruption.action.run()"
      >
        {{ interruption.action.label }}
      </Button>
    </div>

    <DeviceEnvironmentMenu
      v-if="isShowing && menuAnchor"
      v-model:open="isMenuOpen"
      :tab="tab"
      :anchor="menuAnchor"
      :never-asks="neverAsks"
      @closed="frame?.focus()"
    />
  </div>
</template>

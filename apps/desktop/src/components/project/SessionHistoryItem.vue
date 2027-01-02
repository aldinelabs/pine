<script setup lang="ts">
import { ChevronRightIcon, MessageCircleIcon, WorkflowIcon } from "@lucide/vue";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { deviceIcon } from "@/composables/useEnvironments";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import SessionContextMenu from "@/components/sessions/SessionContextMenu.vue";
import OrchestratorIcon from "@/components/assistant/OrchestratorIcon.vue";
import { SESSION_TREE_ROW_CLASS } from "@/components/project/sessionTreeRow";
import SessionStatusIndicator from "@/components/project/SessionStatusIndicator.vue";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import { useSessionStore } from "@/stores/session";
import { useSessionUnreadStore } from "@/stores/sessionUnread";
import { PINE_CLOUD_ID } from "@/shared/pineCloud";
import type { PineSessionGroup } from "@/shared/projects";
import type { ProjectSessionSearchResult } from "@/shared/sessions";

/** One session row of the sidebar tree, at any folder depth. */
const props = withDefaults(
  defineProps<{
    groups: PineSessionGroup[];
    isActive: boolean;
    session: ProjectSessionSearchResult;
    title: string;
    /** Listed under Pinned. */
    pinned?: boolean;
    /** Added to the tooltip where the list does not name the project. */
    projectName?: string;
    /** 1 for a sub-session, shown under the session that started it. */
    depth?: number;
    /** All sub-sessions of this row, listed or behind Show more. */
    subSessionCount?: number;
    /** Sub-sessions listed under this row when expanded; all by default. */
    shownSubSessionCount?: number;
    expanded?: boolean;
    /** Folding in as it appears in the list, or out as it leaves it. */
    motion?: "enter" | "leave";
  }>(),
  { depth: 0, subSessionCount: 0, expanded: false },
);

/** Matches the rows the line runs beside as they fold in or out. */
const LINE_DURATION = `${DURATION_MS}ms`;

const { locale, t } = useI18n();
const sessionStore = useSessionStore();
const sessionMoves = useSessionMovesStore();
const devices = useDeviceConversationsStore();
/** Synced here from the device it goes on on; here it can only be read. */
const away = computed(() => {
  if (!sessionMoves.syncsConversations) return undefined;
  const move = sessionMoves.stateOf(props.session.projectId, props.session.id);
  return move?.phase === "away" ? move : undefined;
});
/** What it does there, which that device says while it can be reached. */
const statusThere = computed(() =>
  away.value ? devices.statuses.get(props.session.id) : undefined,
);
const isRunning = computed(
  () =>
    sessionStore.isSessionRunning(props.session.id) ||
    statusThere.value === "running" ||
    (!statusThere.value &&
      props.depth === 0 &&
      away.value?.activity === "running"),
);
const isOnCloud = computed(() => away.value?.device.id === PINE_CLOUD_ID);
const awayLabel = computed(
  () =>
    away.value &&
    t("sessions.onDevice", {
      device: isOnCloud.value
        ? t("environments.cloud")
        : away.value.device.name || t("environments.anotherDevice"),
    }),
);

const unreadStore = useSessionUnreadStore();
/**
 * Shown in the column under the project icon. What only the user can unblock
 * (an approval, then a question) wins over a run, which wins over unread.
 */
const status = computed(() => {
  const there = statusThere.value;
  if (there === "approval" || there === "answer") return there;
  if (sessionStore.isSessionAwaitingApproval(props.session.id))
    return "approval";
  if (sessionStore.isSessionAwaitingAnswer(props.session.id)) return "answer";
  if (isRunning.value) return "running";
  if (unreadStore.isUnread(props.session.id)) return "unread";
  return "idle";
});

const STATUS_LABELS = {
  approval: "sessions.awaitingApproval",
  answer: "sessions.awaitingAnswer",
  running: "sessions.statusRunning",
  unread: "sessions.statusUnread",
} as const;

/**
 * Runs of one automation share its name, so each row also shows when it
 * started, in the compact form the sidebar has room for.
 */
const runStartedAt = computed(() => {
  const startedAt = props.session.automationRun?.startedAt;
  if (!startedAt) return undefined;
  const date = new Date(startedAt);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat(locale.value, {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
});

/** Started from WeChat, or sent a message from WeChat; not for automation runs. */
const weChatLabel = computed(() => {
  if (props.session.automationRun) return undefined;
  switch (props.session.origin) {
    case "wechat":
      return t("sessions.fromWeChat");
    case "wechat-used":
      return t("sessions.usedFromWeChat");
    default:
      return undefined;
  }
});

const toggleLabel = computed(() =>
  t(props.expanded ? "sessions.hideSubSessions" : "sessions.showSubSessions", {
    count: props.subSessionCount,
  }),
);

/** Tree keys: right shows sub-sessions, left hides them. */
function onKeydown(event: KeyboardEvent) {
  if (props.subSessionCount === 0) return;
  if (
    (event.key === "ArrowRight" && !props.expanded) ||
    (event.key === "ArrowLeft" && props.expanded)
  ) {
    event.preventDefault();
    emit("toggle");
  }
}

const row = ref<{ $el: HTMLElement }>();
const FOLDED = { maxHeight: "0px", opacity: 0, marginTop: "-0.25rem" };
const UNFOLDED = { maxHeight: "1.75rem", opacity: 1, marginTop: "0px" };
let folding: Animation | undefined;

/**
 * Folds the row's height (and the 4px gap above it) so rows below follow.
 * Clips downward only: the status mark and the highlight reach out over the
 * indent, and `overflow: hidden` would cut them off until the fold ends.
 */
function fold(motion: "enter" | "leave") {
  const element = row.value?.$el;
  if (!element?.animate) return;
  folding?.cancel();
  element.style.overflowY = "clip";
  folding = element.animate(
    motion === "enter" ? [FOLDED, UNFOLDED] : [UNFOLDED, FOLDED],
    {
      duration: DURATION_MS,
      easing: EASE_OUT_EXPO,
      fill: motion === "leave" ? "forwards" : "none",
    },
  );
  if (motion === "enter")
    folding.onfinish = () => {
      element.style.overflowY = "";
    };
}

onMounted(() => {
  if (props.motion === "enter") fold("enter");
});
watch(
  () => props.motion,
  (motion, previous) => {
    if (motion === "leave") fold("leave");
    // Back before it finished leaving, as when expanded again at once.
    else if (previous === "leave") fold("enter");
  },
);

/**
 * A click on the row already open toggles its sub-sessions: opening it again
 * would do nothing, so the user means the list under it.
 */
function onClick() {
  if (props.isActive && props.subSessionCount > 0) emit("toggle");
  else emit("open");
}

const emit = defineEmits<{
  open: [];
  search: [];
  pin: [pinned: boolean];
  rename: [];
  fork: [];
  export: [];
  move: [groupId: string | null];
  delete: [];
  dragstart: [event: DragEvent];
  toggle: [];
}>();
</script>

<template>
  <SidebarMenuSubItem
    ref="row"
    :class="motion === 'leave' && 'pointer-events-none'"
    :inert="motion === 'leave' || undefined"
    @dragstart="emit('dragstart', $event)"
  >
    <SessionContextMenu
      :groups="groups"
      :session="session"
      :pinned="depth > 0 ? undefined : pinned"
      :can-rename="!away"
      @search="emit('search')"
      @pin="emit('pin', $event)"
      @rename="emit('rename')"
      @fork="emit('fork')"
      @export="emit('export')"
      @move="emit('move', $event)"
      @delete="emit('delete')"
    >
      <SidebarMenuSubButton
        as="button"
        :class="cn(SESSION_TREE_ROW_CLASS, depth > 0 && 'ps-15')"
        :aria-expanded="subSessionCount > 0 ? expanded : undefined"
        :data-sub-session="depth > 0 || undefined"
        :data-session-id="session.id"
        :data-project-id="session.projectId"
        :draggable="true"
        :is-active="isActive"
        :title="projectName ? `${title} · ${projectName}` : title"
        @click="onClick"
        @keydown="onKeydown"
      >
        <WorkflowIcon
          v-if="session.automationRun"
          data-slot="session-automation-icon"
          class="text-muted-foreground"
          aria-hidden="true"
        />
        <span
          v-else-if="session.fromAssistant"
          data-slot="session-assistant-origin"
          class="flex shrink-0 text-muted-foreground"
          role="img"
          :aria-label="t('sessions.fromAssistant')"
          :title="t('sessions.fromAssistant')"
        >
          <OrchestratorIcon class="size-4" aria-hidden="true" />
        </span>
        <span
          v-else-if="weChatLabel"
          data-slot="session-wechat-origin"
          class="flex shrink-0 text-muted-foreground"
          role="img"
          :aria-label="weChatLabel"
          :title="weChatLabel"
        >
          <MessageCircleIcon class="size-4" aria-hidden="true" />
        </span>
        <span
          data-slot="session-title"
          :data-running="isRunning || undefined"
          :class="cn('truncate', isRunning && 'shimmer')"
          >{{ title }}</span
        >
        <span
          v-if="status !== 'idle'"
          data-slot="session-status-label"
          class="sr-only"
          >{{ t(STATUS_LABELS[status]) }}</span
        >
        <span
          v-if="runStartedAt && !isRunning"
          data-slot="session-automation-time"
          class="ms-auto shrink-0 text-xs text-muted-foreground tabular-nums"
          >{{ runStartedAt }}</span
        >
        <span
          v-if="away"
          data-slot="session-device"
          :class="
            cn(
              'flex shrink-0 text-muted-foreground',
              (!runStartedAt || isRunning) && 'ms-auto',
            )
          "
          role="img"
          :aria-label="awayLabel"
          :title="awayLabel"
        >
          <component
            :is="deviceIcon(isOnCloud ? 'cloud' : 'desktop')"
            class="size-3.5"
            aria-hidden="true"
          />
        </span>
        <!-- A span, not a button: the row is already one; keyboard users
             expand with the arrow keys. A 20px box in the 28px row sits 4px
             from its edge, so its radius is the row's minus 4px. -->
        <span
          v-if="subSessionCount > 0"
          data-slot="session-sub-sessions-toggle"
          :class="
            cn(
              '-me-2 flex size-5 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-border hover:text-sidebar-accent-foreground',
              !away && 'ms-auto',
            )
          "
          :title="toggleLabel"
          @click.stop="emit('toggle')"
        >
          <ChevronRightIcon
            :class="
              cn(
                'size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none',
                expanded && 'rotate-90',
              )
            "
            aria-hidden="true"
          />
        </span>
      </SidebarMenuSubButton>
    </SessionContextMenu>
    <!-- Centred under the project icon, for sub-sessions too, inside the
         row's highlight, which reaches back over the indent. -->
    <SessionStatusIndicator :status="status" />
    <!--
      Tree line from the parent down to its last listed sub-session, centred
      under the parent's first character (12px padding + half a 14px glyph). One
      element, so it stays whole while rows fold in or out: its height
      follows them on the same curve. It starts at the first sub-session's
      top edge, past the 4px gap; each row is 28px plus that gap, and the
      line ends in a curve at the last row's middle.
    -->
    <span
      v-if="subSessionCount > 0"
      data-slot="session-tree-line"
      aria-hidden="true"
      class="session-tree-line pointer-events-none absolute start-[18.5px] top-[calc(100%+0.25rem)] z-10 w-2.5 rounded-es-lg border-s border-b border-muted-foreground/40"
      :style="{
        height: expanded
          ? `calc(${shownSubSessionCount ?? subSessionCount} * 2rem - 1.125rem)`
          : '0px',
        opacity: expanded ? 1 : 0,
      }"
    />
  </SidebarMenuSubItem>
</template>

<style scoped>
.session-tree-line {
  transition-duration: v-bind(LINE_DURATION);
  transition-property: height, opacity;
  transition-timing-function: v-bind(EASE_OUT_EXPO);
}

@media (prefers-reduced-motion: reduce) {
  .session-tree-line {
    transition: none;
  }
}
</style>

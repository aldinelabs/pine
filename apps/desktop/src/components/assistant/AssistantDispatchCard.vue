<script setup lang="ts">
import {
  ChevronRightIcon,
  CircleCheckIcon,
  CircleStopIcon,
  CircleXIcon,
  MessageSquareShareIcon,
  ShieldAlertIcon,
} from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useProjectDisplayName } from "@/composables/useProjectDisplayName";
import { Spinner } from "@/components/ui/spinner";
import type { AssistantDispatchEntry } from "./dispatchEntry";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";

/**
 * A session the Assistant dispatched, in its conversation: the dispatch
 * itself or what the session reported since, as "Project › Session". Once
 * the session exists the card opens it.
 *
 * As a pill it sits 7px inside its reply bubble's edges (the bubble's
 * padding, less a negative margin), and its ends are concentric with the
 * bubble's corners: 24px less 7px is the 17px of a 34px-tall pill.
 */
const props = defineProps<{
  entry: AssistantDispatchEntry;
  /**
   * Inset at the top or bottom of the reply bubble it belongs to, as a
   * one-line pill, rather than a card of its own.
   */
  inset?: "top" | "bottom";
}>();

const { t } = useI18n();
const sessionStore = useSessionStore();
const projectStore = useProjectStore();
const displayName = useProjectDisplayName();
const tabNavigation = useContentTabNavigation();

const session = computed(() =>
  props.entry.sessionId
    ? sessionStore.allRecentSessions.find(
        (candidate) => candidate.id === props.entry.sessionId,
      )
    : undefined,
);
const name = computed(
  () =>
    session.value?.name ||
    props.entry.title ||
    t("project.transcript.sessionNotice.untitled"),
);
const projectName = computed(
  () =>
    displayName(projectStore.projectById(props.entry.projectId)) ||
    props.entry.projectName ||
    "",
);
const LABEL_KEYS = {
  dispatching: "assistant.dispatch.dispatching",
  dispatched: "assistant.dispatch.dispatched",
  "dispatch-failed": "assistant.dispatch.dispatchFailed",
  finished: "assistant.dispatch.finished",
  failed: "assistant.dispatch.failed",
  "awaiting-approval": "assistant.dispatch.awaitingApproval",
  stopped: "assistant.dispatch.stopped",
} as const;
const canOpen = computed(() => !!props.entry.sessionId);

function open(): void {
  const sessionId = props.entry.sessionId;
  if (!sessionId) return;
  // Listed or not yet, the session opens; its tab loads the rest.
  tabNavigation.openSession(
    session.value ?? {
      id: sessionId,
      createdAt: "",
      updatedAt: "",
      messageCount: 0,
      ...(props.entry.title ? { name: props.entry.title } : {}),
    },
    props.entry.projectId,
  );
}
</script>

<template>
  <component
    :is="canOpen ? 'button' : 'div'"
    :type="canOpen ? 'button' : undefined"
    data-testid="assistant-dispatch-card"
    :data-state="entry.state"
    :data-inset="inset"
    class="flex items-center text-left"
    :class="[
      inset
        ? '-mx-2 h-[34px] min-w-0 gap-1.5 rounded-full bg-background/70 px-3 text-xs dark:bg-background/40'
        : 'w-full max-w-md gap-3 rounded-2xl border bg-card px-3 py-2.5 text-sm',
      inset === 'top' && '-mt-1 mb-2',
      inset === 'bottom' && 'mt-2 -mb-1',
      inset &&
        'transition-[border-radius,background-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
      canOpen &&
        (inset
          ? 'cursor-pointer hover:bg-background'
          : 'cursor-pointer transition-colors hover:bg-muted/60'),
    ]"
    @click="open"
  >
    <Spinner
      v-if="entry.state === 'dispatching'"
      class="shrink-0 size-4 [[data-inset]_&]:size-3.5 text-muted-foreground"
      aria-hidden="true"
    />
    <MessageSquareShareIcon
      v-else-if="entry.state === 'dispatched'"
      class="shrink-0 size-4 [[data-inset]_&]:size-3.5 text-muted-foreground"
      aria-hidden="true"
    />
    <ShieldAlertIcon
      v-else-if="entry.state === 'awaiting-approval'"
      class="shrink-0 size-4 [[data-inset]_&]:size-3.5 text-warning"
      aria-hidden="true"
    />
    <CircleXIcon
      v-else-if="entry.state === 'failed' || entry.state === 'dispatch-failed'"
      class="shrink-0 size-4 [[data-inset]_&]:size-3.5 text-destructive"
      aria-hidden="true"
    />
    <CircleStopIcon
      v-else-if="entry.state === 'stopped'"
      class="shrink-0 size-4 [[data-inset]_&]:size-3.5 text-muted-foreground"
      aria-hidden="true"
    />
    <CircleCheckIcon
      v-else
      class="shrink-0 size-4 [[data-inset]_&]:size-3.5 text-muted-foreground"
      aria-hidden="true"
    />
    <span
      class="flex min-w-0 flex-1"
      :class="inset ? 'items-center gap-1.5' : 'flex-col'"
    >
      <span class="shrink-0 text-xs text-muted-foreground">
        {{ t(LABEL_KEYS[entry.state]) }}
      </span>
      <span data-slot="dispatch-target" class="flex min-w-0 items-center gap-1">
        <span v-if="projectName" class="shrink-0 text-muted-foreground">{{
          projectName
        }}</span>
        <ChevronRightIcon
          v-if="projectName"
          class="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <span class="truncate font-medium">{{ name }}</span>
      </span>
    </span>
  </component>
</template>

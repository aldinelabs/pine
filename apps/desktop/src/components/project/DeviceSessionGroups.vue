<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { cloudStateOf, deviceIcon } from "@/composables/useEnvironments";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type {
  DeviceConversation,
  DeviceConversations,
} from "@/shared/deviceConversations";
import { isTemporaryWorkspace } from "@/shared/projects";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import { useSessionHistoryStore } from "@/stores/sessionHistory";
import SessionStatusIndicator from "./SessionStatusIndicator.vue";
import { SESSION_TREE_ROW_CLASS } from "./sessionTreeRow";

/**
 * The conversations on the account's other devices, below this device's
 * projects: one group for each device, in the same list.
 */
const { t } = useI18n();
const store = useDeviceConversationsStore();
const history = useSessionHistoryStore();
const sessionMoves = useSessionMovesStore();
const navigation = useContentTabNavigation();
onMounted(() => store.connect());

const STATUS_LABELS = {
  approval: "sessions.awaitingApproval",
  answer: "sessions.awaitingAnswer",
  running: "sessions.statusRunning",
  unread: "sessions.statusUnread",
} as const;

interface Row {
  conversation: DeviceConversation;
  isSubSession: boolean;
}

/** Sub-sessions stand under the conversation they belong to. */
function rowsOf(conversations: DeviceConversation[]): Row[][] {
  const known = new Set(conversations.map(({ sessionId }) => sessionId));
  const parentOf = ({ parentSessionId }: DeviceConversation) =>
    parentSessionId && known.has(parentSessionId) ? parentSessionId : undefined;
  return conversations
    .filter((conversation) => !parentOf(conversation))
    .map((conversation) => [
      { conversation, isSubSession: false },
      ...conversations
        .filter((child) => parentOf(child) === conversation.sessionId)
        .map((child) => ({ conversation: child, isSubSession: true })),
    ]);
}

/** Apart from the projects, which the same store keeps open or closed. */
const listId = (deviceId: string): string => `device:${deviceId}`;

/** Why nothing goes on there, for Pine Cloud. */
function stateOf({ cloud }: DeviceConversations): string | undefined {
  const state = cloudStateOf(cloud);
  return state && t(`environments.cloudState.${state}`);
}

const groups = computed(() =>
  store.devices
    // Those of cloud projects are listed in their project.
    .map((device) => ({
      ...device,
      conversations: device.conversations.filter(
        ({ sessionId }) => !sessionMoves.isShownHere(sessionId),
      ),
    }))
    .filter(({ conversations }) => conversations.length > 0)
    .map((device) => {
      const families = rowsOf(device.conversations);
      const count = history.visibleCount(listId(device.deviceId));
      return {
        device,
        id: listId(device.deviceId),
        name: device.kind === "cloud" ? t("environments.cloud") : device.name,
        state:
          device.connection.state === "failed"
            ? t("environments.unavailable.offline")
            : stateOf(device),
        rows: families.slice(0, count).flat(),
        hasMore: families.length > count,
      };
    }),
);

const shown = computed(() => {
  const tab = navigation.activeTab.value;
  return tab?.kind === "device" ? tab : undefined;
});

const titleOf = ({ title }: DeviceConversation): string =>
  title || t("project.contentTabs.newSession");
const projectOf = ({ projectId, projectName }: DeviceConversation): string =>
  isTemporaryWorkspace(projectId)
    ? t("projects.temporaryWorkspace")
    : projectName;

function open(
  { deviceId, name, kind }: DeviceConversations,
  conversation: DeviceConversation,
): void {
  const { sessionId, projectId, title } = conversation;
  navigation.openOnDevice(
    { id: deviceId, name, kind },
    { sessionId, projectId, label: title },
  );
}
</script>

<template>
  <Collapsible
    v-for="{ device, id, name, state, rows, hasMore } in groups"
    :key="id"
    as-child
    :open="history.isOpen(id)"
    @update:open="history.setOpen(id, $event)"
  >
    <SidebarMenuItem :data-device-group="device.deviceId">
      <CollapsibleTrigger as-child>
        <SidebarMenuButton class="text-muted-foreground" :title="name">
          <component :is="deviceIcon(device.kind)" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate">{{ name }}</span>
          <span
            v-if="state"
            data-slot="device-state"
            class="shrink-0 text-xs font-normal"
            >{{ state }}</span
          >
        </SidebarMenuButton>
      </CollapsibleTrigger>
      <CollapsibleContent
        class="session-history-content overflow-hidden"
        :style="{
          animationDuration: `${DURATION_MS}ms`,
          animationTimingFunction: EASE_OUT_EXPO,
        }"
      >
        <SidebarMenuSub class="mr-0 translate-x-0 border-l-0 pr-0">
          <SidebarMenuSubItem
            v-for="{ conversation, isSubSession } in rows"
            :key="conversation.sessionId"
          >
            <SidebarMenuSubButton
              as="button"
              :class="cn(SESSION_TREE_ROW_CLASS, isSubSession && 'ps-15')"
              :data-device-session="conversation.sessionId"
              :is-active="
                shown?.device.id === device.deviceId &&
                shown.sessionId === conversation.sessionId
              "
              :title="`${titleOf(conversation)} · ${projectOf(conversation)} · ${name}`"
              @click="open(device, conversation)"
            >
              <span
                data-slot="session-title"
                :data-running="conversation.status === 'running' || undefined"
                :class="
                  cn('truncate', conversation.status === 'running' && 'shimmer')
                "
                >{{ titleOf(conversation) }}</span
              >
              <span v-if="conversation.status !== 'idle'" class="sr-only">{{
                t(STATUS_LABELS[conversation.status])
              }}</span>
            </SidebarMenuSubButton>
            <SessionStatusIndicator :status="conversation.status" />
          </SidebarMenuSubItem>
          <SidebarMenuSubItem v-if="hasMore">
            <SidebarMenuSubButton
              as="button"
              :class="[SESSION_TREE_ROW_CLASS, 'text-muted-foreground']"
              :data-device-show-more="device.deviceId"
              @click="history.showMore(id)"
            >
              <span>{{ t("sessions.showMore") }}</span>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        </SidebarMenuSub>
      </CollapsibleContent>
    </SidebarMenuItem>
  </Collapsible>
</template>

<style scoped>
.session-history-content[data-state="open"] {
  animation-name: device-sessions-expand;
}

.session-history-content[data-state="closed"] {
  animation-name: device-sessions-collapse;
}

@keyframes device-sessions-expand {
  from {
    height: 0;
    opacity: 0;
  }
  to {
    height: var(--reka-collapsible-content-height);
    opacity: 1;
  }
}

@keyframes device-sessions-collapse {
  from {
    height: var(--reka-collapsible-content-height);
    opacity: 1;
  }
  to {
    height: 0;
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .session-history-content[data-state] {
    animation-name: none;
  }
}
</style>

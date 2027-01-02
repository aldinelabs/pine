<script setup lang="ts">
import { Download, Search, Trash2 } from "@lucide/vue";
import OrchestratorIcon from "@/components/assistant/OrchestratorIcon.vue";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import SessionDeleteDialog from "@/components/sessions/SessionDeleteDialog.vue";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Spinner } from "@/components/ui/spinner";
import {
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAfterMenuClose } from "@/composables/useAfterMenuClose";
import { useAssistantEntry } from "@/composables/useAssistantEntry";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useSessionExport } from "@/composables/useSessionExport";
import type { PineSessionSummary } from "@/shared/sessions";
import { useAssistantStore } from "@/stores/assistant";
import { isOrchestratorTab } from "@/stores/contentTabs";
import { useConversationSearchStore } from "@/stores/conversationSearch";
import { useSessionStore } from "@/stores/session";

/**
 * The sidebar's fixed entry for Pine's Assistant, above every project: it
 * opens the Assistant's one tab and shows whether it is working or waits
 * on the user. Its right-click menu offers what a session row's does that
 * applies here: Search, Export, and Delete as Clear conversation.
 */
const { t } = useI18n();
const assistant = useAssistantStore();
const sessionStore = useSessionStore();
const { activeTab } = useContentTabNavigation();
const { openAssistant } = useAssistantEntry();
const { exportSession } = useSessionExport();
const { setOpenMobile } = useSidebar();
const conversationSearch = useConversationSearchStore();
const { afterClose, onCloseAutoFocus } = useAfterMenuClose();
const isClearOpen = ref(false);
const isContextMenuOpen = ref(false);

onMounted(() => {
  void assistant.load().catch(() => undefined);
});

const isActive = computed(() => isOrchestratorTab(activeTab.value));

/** Its conversation: the open tab's, else the one main last reported. */
const sessionId = computed(() => {
  const tab = activeTab.value;
  if (isOrchestratorTab(tab) && tab.state === "bound") return tab.sessionId;
  return assistant.session?.id;
});

const session = computed<PineSessionSummary | null>(() => {
  const id = sessionId.value;
  if (!id) return null;
  return (
    (assistant.session?.id === id ? assistant.session : null) ??
    (sessionStore.activeSession?.id === id ? sessionStore.activeSession : null)
  );
});

const status = computed(() => {
  const id = sessionId.value;
  if (!id) return "idle";
  if (sessionStore.isSessionAwaitingApproval(id)) return "approval";
  if (sessionStore.isSessionAwaitingAnswer(id)) return "answer";
  if (sessionStore.isSessionRunning(id)) return "running";
  return "idle";
});

async function searchConversation(): Promise<void> {
  const id = sessionId.value;
  setOpenMobile(false);
  if (id && (await openAssistant())) conversationSearch.request(id);
}

const STATUS_LABELS = {
  approval: "sessions.awaitingApproval",
  answer: "sessions.awaitingAnswer",
  running: "sessions.statusRunning",
} as const;
</script>

<template>
  <SidebarMenuItem>
    <ContextMenu @update:open="isContextMenuOpen = $event">
      <ContextMenuTrigger as-child>
        <SidebarMenuButton
          data-testid="assistant-entry"
          :data-status="status"
          :is-active="isActive"
          :class="{ 'bg-accent text-accent-foreground': isContextMenuOpen }"
          @click="openAssistant"
        >
          <OrchestratorIcon aria-hidden="true" />
          <span>{{ t("assistant.name") }}</span>
          <span v-if="status !== 'idle'" class="sr-only">{{
            t(STATUS_LABELS[status])
          }}</span>
          <Spinner
            v-if="status === 'running'"
            class="ms-auto size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <span
            v-else-if="status !== 'idle'"
            data-slot="assistant-entry-waiting"
            class="ms-auto size-2 rounded-full bg-warning"
            aria-hidden="true"
          />
        </SidebarMenuButton>
      </ContextMenuTrigger>
      <ContextMenuContent @close-auto-focus="onCloseAutoFocus">
        <ContextMenuGroup>
          <ContextMenuItem
            data-testid="assistant-entry-search"
            :disabled="!session"
            @select="afterClose(searchConversation)"
          >
            <Search aria-hidden="true" />
            {{ t("sessions.findAction") }}
          </ContextMenuItem>
          <ContextMenuItem
            :disabled="!session"
            @select="session && exportSession(session.id)"
          >
            <Download aria-hidden="true" />
            {{ t("sessions.exportAction") }}
          </ContextMenuItem>
          <ContextMenuItem
            variant="destructive"
            data-testid="assistant-entry-clear"
            :disabled="!session"
            @select="isClearOpen = true"
          >
            <Trash2 aria-hidden="true" />
            {{ t("assistant.clear.action") }}
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
    <SessionDeleteDialog
      v-model:open="isClearOpen"
      :session="session"
      assistant
    />
  </SidebarMenuItem>
</template>

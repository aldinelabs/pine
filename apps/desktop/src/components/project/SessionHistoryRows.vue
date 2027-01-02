<script setup lang="ts">
import { useI18n } from "vue-i18n";
import {
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import FirstUseHint from "@/components/help/FirstUseHint.vue";
import SessionHistoryItem from "@/components/project/SessionHistoryItem.vue";
import {
  SESSION_TREE_ROW_CLASS,
  type DisplayRow,
} from "@/components/project/sessionTreeRow";
import type { PineSessionGroup } from "@/shared/projects";
import {
  withoutRelayPrefix,
  type ProjectSessionSearchResult,
} from "@/shared/sessions";
import { useSessionHistoryStore } from "@/stores/sessionHistory";

/** The session rows of one list: a project's, a folder's or the pinned ones. */
defineProps<{
  rows: DisplayRow[];
  activeSessionId: string | null;
  /** The folders a session here can move to. */
  groups: PineSessionGroup[];
  pinned?: boolean;
  /** Names a session's project in its tooltip, where the list does not. */
  projectName?: (projectId: string) => string;
}>();

const emit = defineEmits<{
  open: [session: ProjectSessionSearchResult];
  search: [session: ProjectSessionSearchResult];
  pin: [session: ProjectSessionSearchResult, pinned: boolean];
  rename: [session: ProjectSessionSearchResult];
  fork: [session: ProjectSessionSearchResult];
  export: [session: ProjectSessionSearchResult];
  move: [session: ProjectSessionSearchResult, groupId: string | null];
  delete: [session: ProjectSessionSearchResult];
  dragstart: [event: DragEvent, session: ProjectSessionSearchResult];
}>();

const { t } = useI18n();
const historyStore = useSessionHistoryStore();

function sessionTitle(session: ProjectSessionSearchResult): string {
  return (
    session.name ||
    session.automationRun?.name ||
    (session.preview && withoutRelayPrefix(session.preview)) ||
    t("sessions.newSession")
  );
}
</script>

<template>
  <template
    v-for="{
      session,
      depth,
      subSessionCount,
      shownSubSessionCount,
      lastSubSession,
      moreSubSessionsOf,
      motion,
    } in rows"
    :key="session.id"
  >
    <SessionHistoryItem
      :groups="depth ? [] : groups"
      :depth="depth"
      :pinned="pinned"
      :project-name="projectName?.(session.projectId)"
      :sub-session-count="subSessionCount"
      :shown-sub-session-count="shownSubSessionCount"
      :motion="motion"
      :expanded="historyStore.isOpen(session.id)"
      :is-active="session.id === activeSessionId"
      :session="session"
      :title="sessionTitle(session)"
      @toggle="
        historyStore.setOpen(session.id, !historyStore.isOpen(session.id))
      "
      @dragstart="emit('dragstart', $event, session)"
      @open="emit('open', session)"
      @search="emit('search', session)"
      @pin="emit('pin', session, $event)"
      @rename="emit('rename', session)"
      @fork="emit('fork', session)"
      @export="emit('export', session)"
      @move="emit('move', session, $event)"
      @delete="emit('delete', session)"
    />
    <SidebarMenuSubItem v-if="moreSubSessionsOf && motion !== 'leave'">
      <SidebarMenuSubButton
        as="button"
        :class="[SESSION_TREE_ROW_CLASS, 'ps-15 text-muted-foreground']"
        :data-sub-sessions-show-more="moreSubSessionsOf"
        @click="historyStore.showMore(moreSubSessionsOf)"
      >
        <span>{{ t("sessions.showMore") }}</span>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
    <SidebarMenuSubItem
      v-if="lastSubSession && motion !== 'leave'"
      data-slot="sub-sessions-hint"
    >
      <FirstUseHint
        id="sub-sessions"
        class="my-1 text-xs"
        :text="t('help.hints.subSessions')"
        :guide="{ topic: 'sub-sessions' }"
      />
    </SidebarMenuSubItem>
  </template>
</template>

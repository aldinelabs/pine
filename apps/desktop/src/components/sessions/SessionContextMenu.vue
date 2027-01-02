<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  CopyPlus,
  Download,
  FolderOpen,
  FolderPlus,
  FolderX,
  Pencil,
  Pin,
  PinOff,
  Search,
  Trash2,
} from "@lucide/vue";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useAfterMenuClose } from "@/composables/useAfterMenuClose";
import type { PineSessionGroup } from "@/shared/projects";
import type { PineSessionSummary } from "@/shared/sessions";

const props = withDefaults(
  defineProps<{
    groups: PineSessionGroup[];
    session: PineSessionSummary;
    /** Whether it is pinned; left out for a sub-session, which follows its parent. */
    pinned?: boolean;
    /** Its name is given on the device it is on, and it is copied there. */
    canRename?: boolean;
  }>(),
  { pinned: undefined, canRename: true },
);

const emit = defineEmits<{
  search: [];
  pin: [pinned: boolean];
  rename: [];
  fork: [];
  export: [];
  move: [groupId: string | null];
  delete: [];
  "context-menu-open": [open: boolean];
}>();

const { t } = useI18n();
// The search takes the focus, not the row the menu opened on.
const { afterClose, onCloseAutoFocus } = useAfterMenuClose();
const groupedSessionIds = computed(
  () => new Set(props.groups.flatMap((group) => group.sessionIds)),
);
const isGroupSubmenuOpen = ref(false);
const isContextMenuOpen = ref(false);
let groupSubmenuCloseTimer: ReturnType<typeof setTimeout> | undefined;

function clearGroupSubmenuCloseTimer(): void {
  if (groupSubmenuCloseTimer) {
    clearTimeout(groupSubmenuCloseTimer);
    groupSubmenuCloseTimer = undefined;
  }
}

function openGroupSubmenu(): void {
  clearGroupSubmenuCloseTimer();
  isGroupSubmenuOpen.value = true;
}

function scheduleCloseGroupSubmenu(): void {
  clearGroupSubmenuCloseTimer();
  groupSubmenuCloseTimer = setTimeout(() => {
    isGroupSubmenuOpen.value = false;
    groupSubmenuCloseTimer = undefined;
  }, 300);
}

function updateGroupSubmenuOpen(open: boolean): void {
  if (open) openGroupSubmenu();
  else scheduleCloseGroupSubmenu();
}

function updateContextMenuOpen(open: boolean): void {
  isContextMenuOpen.value = open;
  emit("context-menu-open", open);
}

onUnmounted(clearGroupSubmenuCloseTimer);
</script>

<template>
  <ContextMenu @update:open="updateContextMenuOpen">
    <ContextMenuTrigger
      as-child
      :class="{
        'bg-accent text-accent-foreground': isContextMenuOpen,
      }"
    >
      <slot />
    </ContextMenuTrigger>
    <ContextMenuContent @close-auto-focus="onCloseAutoFocus">
      <ContextMenuGroup>
        <ContextMenuItem
          data-session-action="search"
          @select="afterClose(() => emit('search'))"
        >
          <Search aria-hidden="true" />
          {{ t("sessions.findAction") }}
        </ContextMenuItem>
        <ContextMenuItem
          v-if="props.pinned !== undefined"
          data-session-action="pin"
          @select="emit('pin', !props.pinned)"
        >
          <PinOff v-if="props.pinned" aria-hidden="true" />
          <Pin v-else aria-hidden="true" />
          {{ t(props.pinned ? "sessions.unpinAction" : "sessions.pinAction") }}
        </ContextMenuItem>
        <ContextMenuItem v-if="props.canRename" @select="emit('rename')">
          <Pencil aria-hidden="true" />
          {{ t("sessions.renameAction") }}
        </ContextMenuItem>
        <ContextMenuItem v-if="props.canRename" @select="emit('fork')">
          <CopyPlus aria-hidden="true" />
          {{ t("sessions.forkAction") }}
        </ContextMenuItem>
        <ContextMenuItem @select="emit('export')">
          <Download aria-hidden="true" />
          {{ t("sessions.exportAction") }}
        </ContextMenuItem>
        <ContextMenuSub
          v-if="props.groups.length > 0"
          v-model:open="isGroupSubmenuOpen"
          @update:open="updateGroupSubmenuOpen"
        >
          <ContextMenuSubTrigger
            @pointerenter="openGroupSubmenu"
            @pointerleave="scheduleCloseGroupSubmenu"
          >
            <FolderPlus aria-hidden="true" />
            {{ t("sessions.moveToGroupAction") }}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent
            @pointerenter="openGroupSubmenu"
            @pointerleave="scheduleCloseGroupSubmenu"
          >
            <ContextMenuGroup>
              <ContextMenuItem
                v-for="group in props.groups"
                :key="group.id"
                @select="emit('move', group.id)"
              >
                <FolderOpen aria-hidden="true" />
                {{ group.name }}
              </ContextMenuItem>
              <ContextMenuItem
                v-if="groupedSessionIds.has(props.session.id)"
                @select="emit('move', null)"
              >
                <FolderX aria-hidden="true" />
                {{ t("sessions.removeFromGroupAction") }}
              </ContextMenuItem>
            </ContextMenuGroup>
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuItem variant="destructive" @select="emit('delete')">
          <Trash2 aria-hidden="true" />
          {{ t("sessions.deleteAction") }}
        </ContextMenuItem>
      </ContextMenuGroup>
    </ContextMenuContent>
  </ContextMenu>
</template>

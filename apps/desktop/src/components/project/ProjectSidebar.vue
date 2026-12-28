<script setup lang="ts">
import { useTemplateRef, watch } from "vue";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useSidebarGlassWidth } from "@/composables/useSidebarGlassWidth";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import SidebarAccount from "@/components/octavo/SidebarAccount.vue";
import SidebarSync from "@/components/sync/SidebarSync.vue";
import SidebarUpdate from "@/components/updates/SidebarUpdate.vue";
import UserSwitcher from "@/components/users/UserSwitcher.vue";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useUpdaterStore } from "@/stores/updater";
import { useUsersStore } from "@/stores/users";
import AllProjectsSessionList from "./AllProjectsSessionList.vue";

const emit = defineEmits<{
  manageProjects: [];
  manageUsers: [];
  openOctavo: [];
  manageSkills: [];
  manageMcp: [];
  manageMemory: [];
  openUsage: [];
  manageAutomations: [];
  searchSessions: [];
}>();

const usersStore = useUsersStore();
const accountStore = useAldineAccountStore();
const updater = useUpdaterStore();
const sync = useAccountSyncStore();
// These decide what the footer holds; a web client has no users.
void usersStore.load().catch(() => undefined);
void accountStore.connect();
void sync.connect();

// On a phone the sidebar is a sheet over the content. It steps aside once
// a tab opens or one of its dialogs takes over the screen.
const { isMobile, setOpenMobile } = useSidebar();
const { activeTab } = useContentTabNavigation();
// Opening a session can reuse the empty draft tab, so the session counts too.
watch(
  () => {
    const tab = activeTab.value;
    return tab && "sessionId" in tab ? `${tab.id}:${tab.sessionId}` : tab?.id;
  },
  () => setOpenMobile(false),
);

/** Hands the screen to a dialog the sidebar opens. */
function handOff(open: () => void): void {
  setOpenMobile(false);
  open();
}

const sidebar = useTemplateRef<InstanceType<typeof Sidebar>>("sidebar");
// The sidebar's root element changes between the sheet and the column, so
// the glass looks it up again whenever a narrow window switches between them.
useSidebarGlassWidth(() => {
  void isMobile.value;
  const element: unknown = sidebar.value?.$el;
  return element instanceof HTMLElement ? element : undefined;
});
</script>

<template>
  <Sidebar ref="sidebar" collapsible="offcanvas">
    <div
      aria-hidden="true"
      class="window-drag h-[var(--window-titlebar-height)] shrink-0"
    />
    <!-- Project history stays available across conversation tabs.
         The sidebar's border counts towards the space beside its rows, as the
         window's edge does on the other side. -->
    <SidebarContent class="overflow-hidden md:-me-px">
      <AllProjectsSessionList
        @search="handOff(() => emit('searchSessions'))"
        @manage-projects="handOff(() => emit('manageProjects'))"
        @manage-automations="handOff(() => emit('manageAutomations'))"
        @manage-skills="handOff(() => emit('manageSkills'))"
        @manage-mcp="handOff(() => emit('manageMcp'))"
        @manage-memory="handOff(() => emit('manageMemory'))"
        @open-usage="handOff(() => emit('openUsage'))"
      />
    </SidebarContent>

    <SidebarFooter
      v-if="
        updater.isInSidebar ||
        sync.isInSidebar ||
        accountStore.isAvailable ||
        usersStore.hasSeveralUsers
      "
      class="md:-me-px"
    >
      <!-- One line for both; an update waits until sync has nothing to say. -->
      <SidebarSync
        v-if="sync.isInSidebar"
        @open="handOff(() => (sync.isDetailsOpen = true))"
      />
      <SidebarUpdate
        v-else-if="updater.isInSidebar"
        @open="handOff(() => (updater.isDialogOpen = true))"
      />
      <SidebarAccount
        v-if="accountStore.isAvailable"
        @open-octavo="handOff(() => emit('openOctavo'))"
      />
      <!-- Shows itself only with several users. -->
      <UserSwitcher @manage-users="handOff(() => emit('manageUsers'))" />
    </SidebarFooter>

    <SidebarRail />
  </Sidebar>
</template>

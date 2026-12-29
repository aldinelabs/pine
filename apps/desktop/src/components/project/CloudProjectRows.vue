<script setup lang="ts">
import { CloudDownloadIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { useCloudProjects } from "@/composables/useCloudProjects";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { projectIconNamed } from "@/lib/projectIcons";

/**
 * On the account's machine in the cloud, the account's projects that were not
 * used there yet, below the ones that are there. One click opens one.
 */
const { t } = useI18n();
const { isBusy, open, waiting } = useCloudProjects();
const navigation = useContentTabNavigation();

async function start(workspaceId: string): Promise<void> {
  const projectId = await open(workspaceId);
  if (projectId) navigation.createSessionTab({ projectId });
}
</script>

<template>
  <SidebarMenuItem v-for="workspace in waiting" :key="workspace.id">
    <SidebarMenuButton
      class="text-muted-foreground"
      data-testid="cloud-project"
      :disabled="isBusy"
      :title="t('sync.cloud.openTitle', { name: workspace.name })"
      @click="start(workspace.id)"
    >
      <component :is="projectIconNamed(workspace.icon)" aria-hidden="true" />
      <span class="min-w-0 flex-1 truncate">{{ workspace.name }}</span>
      <CloudDownloadIcon aria-hidden="true" />
    </SidebarMenuButton>
  </SidebarMenuItem>
</template>

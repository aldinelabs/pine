<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useProjectDisplayName } from "@/composables/useProjectDisplayName";
import { projectIconComponent } from "@/lib/projectIcons";
import type { PineProject } from "@/shared/projects";

/** Picks another project whose folders the conversation may work in too. */
const props = defineProps<{ projects: readonly PineProject[] }>();
const emit = defineEmits<{ select: [project: PineProject] }>();
const isOpen = defineModel<boolean>("open", { default: false });

const { t } = useI18n();
const displayName = useProjectDisplayName();

const rows = computed(() =>
  props.projects.map((project) => ({
    project,
    folders: project.folders.map((folder) => folder.path).join(", "),
  })),
);

function select(project: PineProject): void {
  emit("select", project);
  isOpen.value = false;
}
</script>

<template>
  <CommandDialog
    v-model:open="isOpen"
    :title="t('project.composer.attachProjectTitle')"
    :description="t('project.composer.attachProjectDescription')"
  >
    <CommandInput :placeholder="t('projects.searchPlaceholder')" />
    <p aria-hidden="true" class="px-3 pt-2 pb-1 text-xs text-muted-foreground">
      {{ t("project.composer.attachProjectDescription") }}
    </p>
    <CommandList>
      <p
        v-if="rows.length === 0"
        class="py-6 text-center text-sm text-muted-foreground"
      >
        {{ t("project.composer.noOtherProjects") }}
      </p>
      <template v-else>
        <CommandEmpty>{{
          t("project.composer.noProjectMatches")
        }}</CommandEmpty>
        <CommandGroup>
          <CommandItem
            v-for="{ project, folders } in rows"
            :key="project.id"
            data-slot="project-attach-option"
            :value="project.id"
            class="data-[highlighted]:bg-muted data-[highlighted]:text-foreground data-[highlighted]:*:[svg]:text-foreground"
            @select="select(project)"
          >
            <component :is="projectIconComponent(project)" aria-hidden="true" />
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="truncate">{{ displayName(project) }}</span>
              <span
                class="truncate text-xs font-normal text-muted-foreground"
                :title="folders"
                >{{ folders }}</span
              >
            </span>
          </CommandItem>
        </CommandGroup>
      </template>
    </CommandList>
  </CommandDialog>
</template>

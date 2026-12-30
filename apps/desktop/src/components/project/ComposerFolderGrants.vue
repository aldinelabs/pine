<script setup lang="ts">
import { FolderOpenIcon, XIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import type { FolderGrant } from "@/shared/folderAccess";

/** Folders outside the project that the user opened for the conversation. */
defineProps<{ folders: readonly FolderGrant[] }>();
const emit = defineEmits<{ revoke: [path: string] }>();

const { t } = useI18n();

const folderName = (path: string) =>
  path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
</script>

<template>
  <ul
    data-slot="composer-folder-grants"
    class="flex flex-wrap gap-1.5"
    :aria-label="t('project.composer.folderGrants.label')"
  >
    <li
      v-for="folder in folders"
      :key="folder.path"
      :title="folder.path"
      class="flex max-w-full min-w-0 items-center gap-2 rounded-[var(--session-composer-attachment-radius)] bg-muted/60 py-1 pr-1 pl-2.5 text-xs"
    >
      <FolderOpenIcon
        class="size-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span class="truncate">{{ folderName(folder.path) }}</span>
      <span class="shrink-0 text-muted-foreground">
        {{
          t(
            folder.access === "read-only"
              ? "projects.access.readOnly"
              : "projects.access.readWrite",
          )
        }}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        class="size-5 shrink-0"
        :aria-label="
          t('project.composer.folderGrants.revoke', { path: folder.path })
        "
        @click="emit('revoke', folder.path)"
      >
        <XIcon />
      </Button>
    </li>
  </ul>
</template>

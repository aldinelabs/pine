<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FolderGrant } from "@/shared/folderAccess";

/**
 * The folders an approval card asks for. Each can be left out, and one asked
 * for with writing can be opened for reading only.
 */
const props = defineProps<{
  folders: readonly FolderGrant[];
  disabled?: boolean;
}>();
const chosen = defineModel<FolderGrant[]>({ required: true });

const { t } = useI18n();

const chosenAt = (path: string) =>
  chosen.value.find((folder) => folder.path === path);

/** Rebuilt in the order of the request. */
function choose(path: string, choice: FolderGrant | undefined): void {
  chosen.value = props.folders.flatMap((folder) => {
    const next = folder.path === path ? choice : chosenAt(folder.path);
    return next ? [next] : [];
  });
}

function include(folder: FolderGrant, included: unknown): void {
  choose(folder.path, included === true ? { ...folder } : undefined);
}

function setAccess(path: string, access: unknown): void {
  if (access === "read-only" || access === "read-write")
    choose(path, { path, access });
}
</script>

<template>
  <ul class="flex flex-col gap-2">
    <li
      v-for="folder in folders"
      :key="folder.path"
      data-slot="folder-access-choice"
      class="flex min-w-0 items-center gap-3 rounded-lg bg-muted/60 px-3 py-2"
    >
      <Checkbox
        :model-value="Boolean(chosenAt(folder.path))"
        :disabled="disabled"
        :aria-label="
          t('project.approvalRequest.folderAccess.include', {
            path: folder.path,
          })
        "
        @update:model-value="include(folder, $event)"
      />
      <!-- The whole path, wrapped: what is agreed to is never cut short. -->
      <span
        class="min-w-0 flex-1 font-mono text-xs break-all"
        :class="!chosenAt(folder.path) && 'text-muted-foreground'"
        >{{ folder.path }}</span
      >
      <span
        v-if="folder.access === 'read-only'"
        class="shrink-0 text-xs text-muted-foreground"
      >
        {{ t("projects.access.readOnly") }}
      </span>
      <Select
        v-else
        :model-value="chosenAt(folder.path)?.access ?? folder.access"
        :disabled="disabled || !chosenAt(folder.path)"
        @update:model-value="setAccess(folder.path, $event)"
      >
        <SelectTrigger
          size="sm"
          class="shrink-0"
          :aria-label="
            t('project.approvalRequest.folderAccess.access', {
              path: folder.path,
            })
          "
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="read-only">
              {{ t("projects.access.readOnly") }}
            </SelectItem>
            <SelectItem value="read-write">
              {{ t("projects.access.readWrite") }}
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </li>
  </ul>
</template>

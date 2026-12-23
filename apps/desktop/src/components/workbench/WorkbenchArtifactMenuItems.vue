<script setup lang="ts">
import {
  AppWindowIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  EyeIcon,
  FolderOpenIcon,
  HistoryIcon,
  PencilIcon,
  Trash2Icon,
} from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { isWebClient } from "@/lib/clientRuntime";

/**
 * What can be done with one artifact, in the same order in the row's
 * right-click menu and in the dropdown beside its Open button. The dropdown
 * leaves out Open, which the button itself does.
 */
const props = defineProps<{
  menu: "context" | "dropdown";
  /** The file was submitted, so it can have kept versions. */
  submitted: boolean;
  /** The file can be renamed and moved to the trash. */
  editable: boolean;
}>();

const emit = defineEmits<{
  open: [];
  reveal: [];
  copyPath: [];
  preview: [];
  openInTab: [];
  versions: [];
  rename: [];
  trash: [];
}>();

const { t } = useI18n();
// A browser can't reach the computer's file manager or default apps: opening
// the file downloads it.
const isWeb = isWebClient();

const parts = computed(() =>
  props.menu === "context"
    ? {
        Group: ContextMenuGroup,
        Item: ContextMenuItem,
        Separator: ContextMenuSeparator,
      }
    : {
        Group: DropdownMenuGroup,
        Item: DropdownMenuItem,
        Separator: DropdownMenuSeparator,
      },
);
</script>

<template>
  <component :is="parts.Group">
    <component
      :is="parts.Item"
      v-if="menu === 'context'"
      @select="emit('open')"
    >
      <DownloadIcon v-if="isWeb" aria-hidden="true" />
      <ExternalLinkIcon v-else aria-hidden="true" />
      {{ t(isWeb ? "common.downloadFile" : "project.files.open") }}
    </component>
    <component :is="parts.Item" v-if="!isWeb" @select="emit('reveal')">
      <FolderOpenIcon aria-hidden="true" />
      {{ t("project.files.reveal") }}
    </component>
    <component :is="parts.Item" @select="emit('copyPath')">
      <CopyIcon aria-hidden="true" />
      {{ t("project.files.copyPath") }}
    </component>
  </component>
  <component :is="parts.Separator" />
  <component :is="parts.Group">
    <component :is="parts.Item" @select="emit('preview')">
      <EyeIcon aria-hidden="true" />
      {{ t("project.workbench.artifacts.preview") }}
    </component>
    <component :is="parts.Item" @select="emit('openInTab')">
      <AppWindowIcon aria-hidden="true" />
      {{ t("project.workbench.preview.openInTab") }}
    </component>
    <component
      :is="parts.Item"
      v-if="submitted"
      data-testid="workbench-artifact-versions"
      @select="emit('versions')"
    >
      <HistoryIcon aria-hidden="true" />
      {{ t("project.workbench.artifacts.versions.menu") }}
    </component>
  </component>
  <component :is="parts.Separator" />
  <component :is="parts.Group">
    <component :is="parts.Item" :disabled="!editable" @select="emit('rename')">
      <PencilIcon aria-hidden="true" />
      {{ t("project.files.rename") }}
    </component>
    <component
      :is="parts.Item"
      variant="destructive"
      :disabled="!editable"
      @select="emit('trash')"
    >
      <Trash2Icon aria-hidden="true" />
      {{ t("project.files.trash") }}
    </component>
  </component>
</template>

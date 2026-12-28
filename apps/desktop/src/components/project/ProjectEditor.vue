<script setup lang="ts">
import { FolderOpen, FolderPlus, Trash2 } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { PineColorSwatches } from "@/components/pine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import HelpHint from "@/components/help/HelpHint.vue";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import ProjectSyncField from "@/components/sync/ProjectSyncField.vue";
import ProjectFolderPicker from "./ProjectFolderPicker.vue";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  PineProject,
  ProjectColorTheme,
  ProjectColorThemeSetting,
  ProjectFolderInput,
  ProjectIcon,
  ProjectMutationInput,
} from "@/shared/projects";
import {
  DEFAULT_PINE_COLOR_THEME,
  PROJECT_COLOR_THEME_SETTINGS,
  PROJECT_ICONS,
} from "@/shared/projects";
import { projectFoldersOverlap } from "@/shared/projectFolderPaths";
import { projectColorThemeSettingOptions } from "@/lib/projectColorThemes";
import { PROJECT_ICON_COMPONENTS } from "@/lib/projectIcons";

interface Props {
  /** The theme a project that follows Pine's default shows. */
  defaultColorTheme?: ProjectColorTheme;
  isSaving?: boolean;
  project?: PineProject | null;
}

interface EditorProjectFolder extends ProjectFolderInput {
  isAvailable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  defaultColorTheme: DEFAULT_PINE_COLOR_THEME,
  isSaving: false,
  project: null,
});
const emit = defineEmits<{
  cancel: [];
  delete: [];
  submit: [input: ProjectMutationInput];
}>();
const { t } = useI18n();
const name = ref("");
const projectColorTheme = ref<ProjectColorThemeSetting>("default");
const projectIcon = ref<ProjectIcon>("inbox");
const isIconPickerOpen = ref(false);
const folders = ref<EditorProjectFolder[]>([]);
const defaultFolderId = ref("");
const originalFolderNames = new Map<string, string>();

const defaultFolder = computed(() =>
  folders.value.find((folder) => folder.id === defaultFolderId.value),
);
const colorThemeOptions = computed(() =>
  projectColorThemeSettingOptions(props.defaultColorTheme).map((option) => ({
    value: option.value,
    label: t(`projects.editor.colorThemes.${option.value}`),
    color: option.swatch,
    // Dashed: it follows the Appearance setting rather than being a colour.
    class:
      option.value === "default"
        ? "border-2 border-dashed border-foreground/60"
        : undefined,
  })),
);
const contextFolders = computed(() =>
  folders.value.filter((folder) => folder.id !== defaultFolderId.value),
);

const canSubmit = computed(
  () =>
    name.value.trim().length > 0 &&
    folders.value.length > 0 &&
    folders.value.some(
      (folder) =>
        folder.id === defaultFolderId.value &&
        folder.access === "read-write" &&
        folder.isAvailable !== false,
    ) &&
    folders.value.every((folder) => folder.name.trim().length > 0),
);

function reset(): void {
  originalFolderNames.clear();
  name.value = props.project?.name ?? "";
  projectColorTheme.value = props.project?.projectColorTheme ?? "default";
  projectIcon.value = props.project?.projectIcon ?? "inbox";
  folders.value = props.project?.folders.map((folder) => ({ ...folder })) ?? [];
  defaultFolderId.value = props.project?.defaultFolderId ?? "";
  const selectedDefaultFolder = folders.value.find(
    (folder) => folder.id === defaultFolderId.value,
  );
  if (selectedDefaultFolder) selectedDefaultFolder.access = "read-write";
}

function mergeContextFolders(selectedFolders: ProjectFolderInput[]): void {
  // A folder already in the project, or one that contains or sits inside a
  // project folder, would make the project invalid, so it is left out.
  const merged = [...folders.value];
  let skipped = 0;
  for (const folder of selectedFolders) {
    if (
      merged.some((existing) =>
        projectFoldersOverlap(existing.path, folder.path),
      )
    ) {
      skipped += 1;
      continue;
    }
    merged.push({ ...folder, isAvailable: true });
  }
  folders.value = merged;
  if (skipped > 0) {
    toast.warning(t("projects.editor.overlappingFoldersSkipped"), {
      id: "project.editor.overlapping-folders",
    });
  }
}

function chooseDefaultFolder([selectedFolder]: ProjectFolderInput[]): void {
  if (!selectedFolder) return;

  const existingFolder = folders.value.find(
    (folder) => folder.path === selectedFolder.path,
  );
  const chosen: EditorProjectFolder = existingFolder ?? {
    ...selectedFolder,
  };
  chosen.access = "read-write";
  chosen.isAvailable = true;
  // Folders that contain the new default or sit inside it cannot stay
  // alongside it: moving the default from A into A/B drops A rather than
  // keeping it as a context folder the project would then reject.
  const kept = folders.value.filter(
    (folder) =>
      folder.id === chosen.id ||
      !projectFoldersOverlap(folder.path, chosen.path),
  );
  folders.value = existingFolder ? kept : [...kept, chosen];
  defaultFolderId.value = chosen.id;
}

function removeFolder(folderId: string): void {
  folders.value = folders.value.filter((folder) => folder.id !== folderId);
  if (defaultFolderId.value === folderId) {
    defaultFolderId.value = folders.value[0]?.id ?? "";
  }
}

function updateFolderName(folder: EditorProjectFolder, name: string): void {
  folder.name = name;
}

function startRenamingFolder(folder: EditorProjectFolder): void {
  originalFolderNames.set(folder.id, folder.name);
}

function finishRenamingFolder(folder: EditorProjectFolder): void {
  folder.name =
    folder.name.trim() || originalFolderNames.get(folder.id) || folder.name;
  originalFolderNames.delete(folder.id);
}

function cancelRenamingFolder(
  folder: EditorProjectFolder,
  event: KeyboardEvent,
): void {
  folder.name = originalFolderNames.get(folder.id) ?? folder.name;
  originalFolderNames.delete(folder.id);
  (event.currentTarget as HTMLInputElement).blur();
}

function updateFolderAccess(
  folder: EditorProjectFolder,
  access: unknown,
): void {
  if (access === "read-only" || access === "read-write") {
    folder.access = access;
  }
}

function updateProjectColorTheme(value: unknown): void {
  if (
    typeof value === "string" &&
    PROJECT_COLOR_THEME_SETTINGS.includes(value as ProjectColorThemeSetting)
  ) {
    projectColorTheme.value = value as ProjectColorThemeSetting;
  }
}

function selectProjectIcon(icon: ProjectIcon): void {
  projectIcon.value = icon;
  isIconPickerOpen.value = false;
}

function toFolderInput(folder: EditorProjectFolder): ProjectFolderInput {
  return {
    access: folder.access,
    id: folder.id,
    name: folder.name.trim(),
    path: folder.path,
  };
}

function submit(): void {
  if (!canSubmit.value || props.isSaving) return;
  emit("submit", {
    defaultFolderId: defaultFolderId.value,
    folders: folders.value.map(toFolderInput),
    name: name.value.trim(),
    projectColorTheme: projectColorTheme.value,
    projectIcon: projectIcon.value,
  });
}

watch(() => props.project, reset, { immediate: true });
</script>

<template>
  <form class="flex min-h-0 flex-col" @submit.prevent="submit">
    <ScrollArea class="min-h-0 flex-1">
      <FieldGroup class="gap-5 px-6 py-2">
        <Field>
          <FieldLabel for="project-name">
            {{ t("projects.editor.nameLabel") }}
          </FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <Popover v-model:open="isIconPickerOpen">
                <PopoverTrigger as-child>
                  <InputGroupButton
                    data-slot="project-icon-trigger"
                    size="icon-xs"
                    :aria-label="t('projects.editor.iconLabel')"
                    :title="t('projects.editor.iconLabel')"
                  >
                    <component :is="PROJECT_ICON_COMPONENTS[projectIcon]" />
                  </InputGroupButton>
                </PopoverTrigger>
                <PopoverContent align="start" class="w-auto p-2">
                  <div
                    role="listbox"
                    class="grid grid-cols-8 gap-1"
                    :aria-label="t('projects.editor.iconLabel')"
                  >
                    <Button
                      v-for="icon in PROJECT_ICONS"
                      :key="icon"
                      data-slot="project-icon-option"
                      :data-icon-name="icon"
                      type="button"
                      role="option"
                      size="icon-sm"
                      :variant="icon === projectIcon ? 'secondary' : 'ghost'"
                      :aria-selected="icon === projectIcon"
                      :aria-label="icon"
                      :title="icon"
                      @click="selectProjectIcon(icon)"
                    >
                      <component :is="PROJECT_ICON_COMPONENTS[icon]" />
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </InputGroupAddon>
            <InputGroupInput
              id="project-name"
              v-model="name"
              maxlength="100"
              autocomplete="off"
              :placeholder="t('projects.editor.namePlaceholder')"
            />
          </InputGroup>
        </Field>

        <Field>
          <FieldTitle id="project-color-theme-label">
            {{ t("projects.editor.colorThemeLabel") }}
          </FieldTitle>
          <PineColorSwatches
            :model-value="projectColorTheme"
            :options="colorThemeOptions"
            labelledby="project-color-theme-label"
            item-slot="project-color-theme-option"
            @update:model-value="updateProjectColorTheme"
          />
        </Field>

        <Field orientation="horizontal">
          <FieldTitle id="default-folder-label" class="shrink-0">
            {{ t("projects.editor.defaultFolderLabel") }}
          </FieldTitle>

          <div
            v-if="defaultFolder"
            class="ml-auto flex min-w-0 items-center justify-end gap-3"
            data-testid="default-folder-row"
            aria-labelledby="default-folder-label"
          >
            <span class="truncate text-sm text-muted-foreground">
              {{ defaultFolder.path }}
            </span>
            <ProjectFolderPicker mode="default" @picked="chooseDefaultFolder">
              <Button
                type="button"
                variant="outline"
                size="sm"
                class="shrink-0"
                data-testid="change-default-folder"
              >
                <FolderOpen data-icon="inline-start" />
                {{ t("projects.editor.changeDefaultFolder") }}
              </Button>
            </ProjectFolderPicker>
          </div>

          <div v-else class="ml-auto">
            <ProjectFolderPicker mode="default" @picked="chooseDefaultFolder">
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="choose-default-folder"
              >
                <FolderOpen data-icon="inline-start" />
                {{ t("projects.editor.chooseDefaultFolder") }}
              </Button>
            </ProjectFolderPicker>
          </div>
        </Field>

        <Field>
          <div class="flex items-center justify-between gap-4">
            <div class="flex min-w-0 items-baseline gap-2">
              <FieldTitle>
                {{ t("projects.editor.contextFoldersLabel") }}
              </FieldTitle>
              <HelpHint
                :label="t('help.projectFoldersGuide')"
                :guide="{ topic: 'project-folders' }"
              >
                {{ t("projects.createDescription") }}
              </HelpHint>
            </div>
            <ProjectFolderPicker mode="context" @picked="mergeContextFolders">
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="add-context-folders"
              >
                <FolderPlus data-icon="inline-start" />
                {{ t("projects.editor.addContextFolders") }}
              </Button>
            </ProjectFolderPicker>
          </div>

          <div
            v-if="contextFolders.length > 0"
            data-testid="context-folder-table"
            class="overflow-hidden rounded-lg"
          >
            <Table class="table-fixed">
              <TableHeader class="bg-muted">
                <TableRow>
                  <TableHead class="w-28 px-4 py-3">
                    {{ t("projects.editor.folderName") }}
                  </TableHead>
                  <TableHead class="px-4 py-3">
                    {{ t("projects.editor.folderPath") }}
                  </TableHead>
                  <TableHead class="w-32 px-4 py-3">
                    {{ t("projects.editor.accessLabel") }}
                  </TableHead>
                  <TableHead class="w-12 px-2 py-3">
                    <span class="sr-only">
                      {{ t("projects.editor.actionsLabel") }}
                    </span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody class="[&>tr:nth-child(even):not(:hover)]:bg-muted/30">
                <TableRow
                  v-for="folder in contextFolders"
                  :key="folder.id"
                  data-testid="context-folder-row"
                >
                  <TableCell class="px-4 py-3">
                    <Input
                      :id="`folder-name-${folder.id}`"
                      :model-value="folder.name"
                      data-testid="folder-name-input"
                      class="h-8 w-full min-w-0"
                      maxlength="100"
                      :aria-label="t('projects.editor.folderName')"
                      @update:model-value="
                        updateFolderName(folder, String($event))
                      "
                      @focus="startRenamingFolder(folder)"
                      @blur="finishRenamingFolder(folder)"
                      @keydown.enter.prevent="finishRenamingFolder(folder)"
                      @keydown.esc.prevent="
                        cancelRenamingFolder(folder, $event)
                      "
                    />
                  </TableCell>
                  <TableCell class="min-w-0 px-4 py-3">
                    <div class="flex min-w-0 items-center gap-2">
                      <span class="min-w-0 truncate text-muted-foreground">
                        {{ folder.path }}
                      </span>
                      <Badge
                        v-if="folder.isAvailable === false"
                        variant="destructive"
                      >
                        {{ t("projects.unavailable") }}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell class="px-4 py-3">
                    <Select
                      :model-value="folder.access"
                      @update:model-value="updateFolderAccess(folder, $event)"
                    >
                      <SelectTrigger
                        size="sm"
                        class="w-full"
                        :aria-label="
                          t('projects.editor.folderAccess', {
                            name: folder.name,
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
                  </TableCell>
                  <TableCell class="px-2 py-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      :aria-label="t('projects.editor.removeFolder')"
                      :title="t('projects.editor.removeFolder')"
                      @click="removeFolder(folder.id)"
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </Field>

        <ProjectSyncField
          v-if="project"
          :project-id="project.id"
          @leave="emit('cancel')"
        />
      </FieldGroup>
    </ScrollArea>

    <DialogFooter class="shrink-0 px-6 pt-4 pb-6">
      <Button
        v-if="project"
        data-action="delete-project"
        type="button"
        variant="destructive"
        class="mr-auto"
        :disabled="isSaving"
        @click="emit('delete')"
      >
        <Trash2 data-icon="inline-start" />
        {{ t("projects.deleteAction") }}
      </Button>
      <Button type="button" variant="outline" @click="emit('cancel')">
        {{ t("common.cancel") }}
      </Button>
      <Button type="submit" :disabled="!canSubmit || isSaving">
        <Spinner v-if="isSaving" data-icon="inline-start" />
        {{
          isSaving
            ? t("common.saving")
            : project
              ? t("common.save")
              : t("projects.createAction")
        }}
      </Button>
    </DialogFooter>
  </form>
</template>

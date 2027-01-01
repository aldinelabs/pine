<script setup lang="ts">
import {
  CloudCheckIcon,
  CloudOffIcon,
  LockIcon,
  ShieldAlertIcon,
  SlidersHorizontalIcon,
} from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { useSyncRequest } from "@/composables/useSyncRequest";
import type { ProjectSyncStatus, SyncConflict } from "@/shared/accountSync";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useProjectStore } from "@/stores/project";
import MoreRoom from "./MoreRoom.vue";
import SyncConflicts from "./SyncConflicts.vue";
import SyncProblem from "./SyncProblem.vue";
import SyncProgress from "./SyncProgress.vue";

/** What the sidebar's line is about: what needs the person, then progress. */
const { t } = useI18n();
const sync = useAccountSyncStore();
const projectStore = useProjectStore();
const { isBusy, run } = useSyncRequest();
const conflicts = ref<Record<string, SyncConflict[]>>({});

const nameOf = (projectId: string) =>
  projectStore.projects.find(({ id }) => id === projectId)?.name ?? "";
const isActive = ({ phase }: ProjectSyncStatus) =>
  phase === "scanning" || phase === "syncing";
/** Projects with something to say, those that need the person first. */
const projects = computed(() => {
  const weight = (project: ProjectSyncStatus) =>
    project.conflicts > 0 ? 0 : project.phase === "error" ? 1 : 2;
  return (sync.status?.projects ?? [])
    .filter(
      (project) =>
        project.conflicts > 0 || project.phase === "error" || isActive(project),
    )
    .sort((left, right) => weight(left) - weight(right));
});
const isUntrusted = computed(() => sync.status?.untrustedKey !== undefined);
const settingsProblem = computed(() => {
  const { indicator } = sync;
  return indicator.kind === "error" &&
    !indicator.projectId &&
    !isUntrusted.value
    ? indicator
    : undefined;
});
const isFull = computed(
  () =>
    sync.indicator.kind === "full" ||
    (sync.status?.projects.some(({ phase }) => phase === "full") ?? false),
);
const isLocked = computed(() => sync.isOn && sync.status?.isLocked === true);
const needsSettingsChoice = computed(
  () => sync.status?.needsSettingsChoice === true,
);
const isQuiet = computed(
  () =>
    !needsSettingsChoice.value &&
    !projects.value.length &&
    !settingsProblem.value &&
    !isFull.value &&
    !isLocked.value &&
    !isUntrusted.value,
);

function declineSettings(): void {
  void run((api) => api.setSettings({ enabled: false }));
}

/** The Sync page asks which ones, with what differs. */
function chooseSettings(): void {
  sync.wantsSettingsChoice = true;
  sync.openSettings();
}

async function loadConflicts(projectId: string): Promise<void> {
  const files = await window.pine?.accountSync
    ?.files(projectId)
    .catch(() => undefined);
  if (files)
    conflicts.value = { ...conflicts.value, [projectId]: files.conflicts };
}

watch(
  () =>
    sync.isDetailsOpen
      ? projects.value
          .filter((project) => project.conflicts > 0)
          .map((project) => `${project.projectId} ${project.conflicts}`)
          .join("\n")
      : "",
  (list) => {
    for (const line of list.split("\n").filter(Boolean))
      void loadConflicts(line.split(" ")[0]);
  },
  { immediate: true },
);
</script>

<template>
  <Dialog v-model:open="sync.isDetailsOpen">
    <DialogContent class="sm:max-w-lg" data-testid="sync-details">
      <DialogHeader>
        <DialogTitle>{{ t("sync.details.title") }}</DialogTitle>
        <DialogDescription>
          {{ t("sync.details.description") }}
        </DialogDescription>
      </DialogHeader>

      <DialogScrollArea class="max-h-[min(60vh,28rem)]">
        <div class="flex flex-col gap-5">
          <section
            v-for="project in projects"
            :key="project.projectId"
            class="flex flex-col gap-2"
            :aria-label="nameOf(project.projectId)"
          >
            <div class="flex items-center justify-between gap-3">
              <h3 class="min-w-0 truncate text-sm font-medium">
                {{ nameOf(project.projectId) }}
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                @click="sync.openProject(project.projectId)"
              >
                {{ t("sync.details.manage") }}
              </Button>
            </div>
            <template v-if="project.conflicts > 0">
              <SyncConflicts
                v-if="conflicts[project.projectId]"
                :project-id="project.projectId"
                :conflicts="conflicts[project.projectId]"
                @changed="loadConflicts(project.projectId)"
              />
              <template v-else>
                <Skeleton
                  v-for="row in Math.min(project.conflicts, 3)"
                  :key="row"
                  class="h-28 w-full"
                />
              </template>
            </template>
            <SyncProblem
              v-if="project.phase === 'error'"
              :project-id="project.projectId"
              :message="project.message"
            />
            <SyncProgress v-else-if="isActive(project)" :status="project" />
          </section>

          <SyncProblem v-if="settingsProblem" />

          <Item v-if="isFull" variant="muted" size="sm" role="status">
            <ItemMedia variant="icon">
              <CloudOffIcon class="text-amber-600 dark:text-amber-400" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{{ t("sync.indicator.full") }}</ItemTitle>
              <ItemDescription class="line-clamp-none">
                {{ t("sync.details.fullDescription") }}
              </ItemDescription>
            </ItemContent>
          </Item>
          <MoreRoom v-if="isFull" @leave="sync.isDetailsOpen = false" />

          <Item v-if="isUntrusted" variant="muted" size="sm" role="status">
            <ItemMedia variant="icon">
              <ShieldAlertIcon class="text-amber-600 dark:text-amber-400" />
            </ItemMedia>
            <ItemContent class="min-w-56">
              <ItemTitle>{{ t("sync.problem.key-untrusted") }}</ItemTitle>
              <ItemDescription class="line-clamp-none">
                {{ t("sync.problemDetail.key-untrusted") }}
              </ItemDescription>
            </ItemContent>
            <ItemActions class="ml-auto">
              <Button type="button" size="sm" @click="sync.openSettings()">
                {{ t("sync.details.review") }}
              </Button>
            </ItemActions>
          </Item>

          <Item v-if="isLocked" variant="muted" size="sm" role="status">
            <ItemMedia variant="icon">
              <LockIcon class="text-amber-600 dark:text-amber-400" />
            </ItemMedia>
            <ItemContent class="min-w-56">
              <ItemTitle>{{ t("preferences.sync.lockedTitle") }}</ItemTitle>
              <ItemDescription class="line-clamp-none">
                {{ t("preferences.sync.lockedDescription") }}
              </ItemDescription>
            </ItemContent>
            <ItemActions class="ml-auto">
              <Button type="button" size="sm" @click="sync.openSettings()">
                {{ t("preferences.sync.unlock") }}
              </Button>
            </ItemActions>
          </Item>

          <Item
            v-if="needsSettingsChoice"
            variant="muted"
            size="sm"
            role="status"
          >
            <ItemMedia variant="icon">
              <SlidersHorizontalIcon
                class="text-amber-600 dark:text-amber-400"
              />
            </ItemMedia>
            <ItemContent class="min-w-56">
              <ItemTitle>{{ t("sync.indicator.settings") }}</ItemTitle>
              <ItemDescription class="line-clamp-none">
                {{ t("sync.details.settingsDescription") }}
              </ItemDescription>
            </ItemContent>
            <ItemActions class="ml-auto">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="settings-sync-decline"
                :disabled="isBusy"
                @click="declineSettings"
              >
                {{ t("sync.details.settingsDecline") }}
              </Button>
              <Button
                type="button"
                size="sm"
                data-testid="settings-sync-choose"
                @click="chooseSettings"
              >
                {{ t("sync.details.settingsChoose") }}
              </Button>
            </ItemActions>
          </Item>

          <p
            v-if="isQuiet"
            class="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <CloudCheckIcon class="size-4" aria-hidden="true" />
            {{ t("sync.details.quiet") }}
          </p>
        </div>
      </DialogScrollArea>

      <DialogFooter>
        <Button type="button" variant="outline" @click="sync.openSettings()">
          {{ t("sync.details.openSettings") }}
        </Button>
        <Button type="button" @click="sync.isDetailsOpen = false">
          {{ t("common.done") }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

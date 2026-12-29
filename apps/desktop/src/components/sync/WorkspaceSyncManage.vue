<script setup lang="ts">
import { FileIcon } from "@lucide/vue";
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useSyncPaths } from "@/composables/useSyncPaths";
import { useSyncRequest } from "@/composables/useSyncRequest";
import type { ProjectSyncStatus, SkippedEntry } from "@/shared/accountSync";
import type { ProjectSyncFiles } from "@/shared/accountSyncApi";
import { useAccountSyncStore } from "@/stores/accountSync";
import SkippedFiles from "./SkippedFiles.vue";
import SyncConflicts from "./SyncConflicts.vue";
import SyncDialogBody from "./SyncDialogBody.vue";
import SyncProblem from "./SyncProblem.vue";
import SyncProgress from "./SyncProgress.vue";

/** How a project that syncs is doing, what it leaves out, and stopping it. */
const props = defineProps<{ name: string; status: ProjectSyncStatus }>();
const emit = defineEmits<{ done: [] }>();
const { t } = useI18n();
const { isBusy, run } = useSyncRequest();
const sync = useAccountSyncStore();
const { displayPath } = useSyncPaths(() => props.status.projectId);
const files = ref<ProjectSyncFiles>();
const isStopOpen = ref(false);
const MOST_ROWS = 50;

async function load(): Promise<void> {
  const next = await window.pine?.accountSync
    ?.files(props.status.projectId)
    .catch(() => undefined);
  if (next) files.value = next;
  // Nothing to list is better than a placeholder that never ends.
  else
    files.value ??= { skipped: [], choices: {}, conflicts: [], elsewhere: [] };
}
watch(
  () => [
    props.status.projectId,
    props.status.lastSyncedAt,
    props.status.conflicts,
  ],
  load,
  { immediate: true },
);

async function choose(entry: SkippedEntry, isOn: boolean): Promise<void> {
  const { projectId } = props.status;
  await run((api) =>
    api.choose({
      projectId,
      path: entry.path,
      choice: isOn ? "always" : "never",
    }),
  );
  await load();
}

async function stop(deleteCloud: boolean): Promise<void> {
  const { projectId } = props.status;
  if (await run((api) => api.stop({ projectId, deleteCloud }))) emit("done");
}
</script>

<template>
  <SyncDialogBody>
    <SyncProblem
      v-if="status.phase === 'error'"
      class="shrink-0"
      :project-id="status.projectId"
      :message="status.message"
    />
    <SyncProgress v-else class="shrink-0" :status="status" />
    <DialogScrollArea v-if="files" class="flex-1">
      <div class="flex flex-col gap-6">
        <section v-if="files.conflicts.length" class="flex flex-col gap-2">
          <h3 class="text-sm font-medium">{{ t("sync.conflict.title") }}</h3>
          <SyncConflicts
            :project-id="status.projectId"
            :conflicts="files.conflicts"
            @changed="load"
          />
        </section>
        <section
          v-if="
            files.skipped.length ||
            Object.values(files.choices).includes('always')
          "
          class="flex flex-col gap-3"
        >
          <div>
            <h3 class="text-sm font-medium">
              {{ t("sync.project.skippedTitle") }}
            </h3>
            <p class="text-sm text-muted-foreground">
              {{ t("sync.project.skippedDescription") }}
            </p>
          </div>
          <SkippedFiles
            :project-id="status.projectId"
            :skipped="files.skipped"
            :choices="files.choices"
            :disabled="isBusy"
            @choose="choose"
          />
        </section>
        <p v-else class="text-sm text-muted-foreground">
          {{ t("sync.project.allSynced") }}
        </p>
        <section
          v-if="files.elsewhere.length"
          class="flex flex-col gap-1"
          data-testid="sync-elsewhere"
        >
          <h3 class="text-sm font-medium">
            {{ t("sync.project.elsewhere") }}
          </h3>
          <ul>
            <li
              v-for="entry in files.elsewhere.slice(0, MOST_ROWS)"
              :key="`${entry.device}/${entry.path}`"
              class="flex min-h-9 items-center gap-2.5 text-sm"
            >
              <FileIcon
                class="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1 truncate">
                {{ displayPath(entry.path) }}
              </span>
              <span class="shrink-0 text-xs text-muted-foreground">
                {{ t("sync.project.elsewhereOn", { device: entry.device }) }}
              </span>
            </li>
          </ul>
          <p
            v-if="files.elsewhere.length > MOST_ROWS"
            class="text-xs text-muted-foreground"
          >
            {{
              t("sync.project.more", {
                count: files.elsewhere.length - MOST_ROWS,
              })
            }}
          </p>
        </section>
      </div>
    </DialogScrollArea>
    <!-- One line, which is all there is to say most of the time. -->
    <Skeleton v-else class="h-5 w-1/3 shrink-0" />
  </SyncDialogBody>
  <DialogFooter>
    <Button
      type="button"
      variant="destructive"
      class="mr-auto"
      data-testid="sync-stop"
      :disabled="isBusy"
      @click="isStopOpen = true"
    >
      {{ t("sync.project.stop") }}
    </Button>
    <Button type="button" @click="emit('done')">
      {{ t("common.done") }}
    </Button>
  </DialogFooter>

  <AlertDialog v-model:open="isStopOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("sync.project.stopTitle", { name }) }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("sync.project.stopDescription") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <!-- Long labels, so each has a line of its own. -->
      <AlertDialogFooter class="sm:flex-col sm:justify-start">
        <AlertDialogAction data-testid="sync-stop-keep" @click="stop(false)">
          {{ t("sync.project.stopOnly") }}
        </AlertDialogAction>
        <!-- The machine in the cloud must not delete the account's copy. -->
        <AlertDialogAction
          v-if="!sync.isCloud"
          variant="destructive"
          data-testid="sync-stop-delete"
          @click="stop(true)"
        >
          {{ t("sync.project.stopAndDelete") }}
        </AlertDialogAction>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useSyncFormat } from "@/composables/useSyncFormat";
import { useSyncRequest } from "@/composables/useSyncRequest";
import type {
  SkippedEntry,
  SyncChoice,
  UploadSummary,
} from "@/shared/accountSync";
import { useAccountSyncStore } from "@/stores/accountSync";
import SkippedFiles from "./SkippedFiles.vue";

/** The summary before a project's first upload. Nothing is sent before it. */
const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ cancel: [] }>();
const { t } = useI18n();
const { amount, size } = useSyncFormat();
const sync = useAccountSyncStore();
const preview = useSyncRequest();
const start = useSyncRequest();
const summary = ref<UploadSummary>();
const choices = ref<Record<string, SyncChoice>>({});

async function load(): Promise<void> {
  const result = await preview.run((api) => api.preview(props.projectId));
  summary.value = result?.summary;
}
onMounted(load);

const totals = computed(() => {
  const { files = 0, bytes = 0, skipped = [] } = summary.value ?? {};
  const upload = { files, bytes };
  const stays = { files: 0, bytes: 0 };
  for (const entry of skipped) {
    const side = choices.value[entry.path] === "always" ? upload : stays;
    side.files += entry.files;
    side.bytes += entry.bytes;
  }
  return { upload, stays };
});
const left = computed(() => {
  const usage = sync.status?.usage;
  return usage ? Math.max(0, usage.limit - usage.bytes) : undefined;
});
const isTooMuch = computed(
  () => left.value !== undefined && totals.value.upload.bytes > left.value,
);

function choose(entry: SkippedEntry, isOn: boolean): void {
  const next = { ...choices.value };
  if (isOn) next[entry.path] = "always";
  else delete next[entry.path];
  choices.value = next;
}

/** The dialog then shows how the project syncs, once the status says it does. */
function begin(): void {
  const { projectId } = props;
  void start.run((api) =>
    api.start({ projectId, choices: { ...choices.value } }),
  );
}
</script>

<template>
  <!-- As high while the files are counted as with the result. -->
  <div
    class="flex h-96 min-h-0 flex-col gap-5"
    :aria-busy="preview.isBusy.value"
  >
    <template v-if="summary">
      <dl class="grid shrink-0 grid-cols-2 gap-3" data-testid="sync-summary">
        <div class="flex flex-col gap-0.5 rounded-2xl bg-muted/50 px-4 py-3">
          <dt class="text-xs text-muted-foreground">
            {{ t("sync.project.upload") }}
          </dt>
          <dd class="text-sm font-medium tabular-nums">
            {{ amount(totals.upload.files, totals.upload.bytes) }}
          </dd>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl bg-muted/50 px-4 py-3">
          <dt class="text-xs text-muted-foreground">
            {{ t("sync.project.stays") }}
          </dt>
          <dd class="text-sm font-medium tabular-nums">
            {{ amount(totals.stays.files, totals.stays.bytes) }}
          </dd>
        </div>
      </dl>
      <p
        v-if="isTooMuch"
        role="alert"
        class="shrink-0 text-sm text-destructive"
      >
        {{ t("sync.project.notEnough", { size: size(left ?? 0) }) }}
      </p>
      <div
        v-if="summary.skipped.length"
        class="flex min-h-0 flex-1 flex-col gap-3"
      >
        <div class="shrink-0">
          <h3 class="text-sm font-medium">
            {{ t("sync.project.skippedTitle") }}
          </h3>
          <p class="text-sm text-muted-foreground">
            {{ t("sync.project.skippedDescription") }}
          </p>
        </div>
        <DialogScrollArea class="flex-1">
          <SkippedFiles
            :project-id="projectId"
            :skipped="summary.skipped"
            :choices="choices"
            :disabled="start.isBusy.value"
            @choose="choose"
          />
        </DialogScrollArea>
      </div>
      <p v-else class="text-sm text-muted-foreground">
        {{ t("sync.project.allSynced") }}
      </p>
    </template>
    <template v-else-if="preview.isBusy.value">
      <div class="grid shrink-0 grid-cols-2 gap-3">
        <Skeleton v-for="card in 2" :key="card" class="h-16 rounded-2xl" />
      </div>
      <Skeleton class="h-10 w-2/3 shrink-0" />
      <Skeleton class="min-h-0 flex-1" />
    </template>
    <Button
      v-else
      type="button"
      variant="outline"
      class="m-auto"
      data-testid="sync-preview-again"
      @click="load"
    >
      {{ t("sync.project.tryAgain") }}
    </Button>
  </div>
  <DialogFooter>
    <Button type="button" variant="outline" @click="emit('cancel')">
      {{ t("common.cancel") }}
    </Button>
    <Button
      type="button"
      data-testid="sync-start"
      :disabled="!summary || isTooMuch || start.isBusy.value"
      @click="begin"
    >
      <Spinner v-if="start.isBusy.value" data-icon="inline-start" />
      {{ t("sync.project.start") }}
    </Button>
  </DialogFooter>
</template>

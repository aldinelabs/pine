<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Progress } from "@/components/ui/progress";
import { useSyncFormat } from "@/composables/useSyncFormat";
import type { ProjectSyncStatus } from "@/shared/accountSync";

/** What a project's sync is doing, with a bar while the amount is known. */
const props = defineProps<{ status: ProjectSyncStatus }>();
const { t } = useI18n();
const { size, time } = useSyncFormat();
const isMeasured = computed(
  () => props.status.phase === "syncing" && props.status.bytesTotal > 0,
);
const percent = computed(() =>
  Math.min(100, (props.status.bytesDone / props.status.bytesTotal) * 100),
);
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2" data-testid="sync-progress">
    <div
      class="flex items-center justify-between gap-3 text-sm text-muted-foreground"
    >
      <span>{{ t(`sync.phase.${status.phase}`) }}</span>
      <span v-if="isMeasured" class="shrink-0 tabular-nums">
        {{
          t("sync.details.progress", {
            done: size(status.bytesDone),
            total: size(status.bytesTotal),
          })
        }}
      </span>
      <span
        v-else-if="status.phase === 'idle' && status.lastSyncedAt"
        class="shrink-0"
      >
        {{
          t("preferences.sync.lastSynced", { time: time(status.lastSyncedAt) })
        }}
      </span>
    </div>
    <Progress v-if="isMeasured" :model-value="percent" />
  </div>
</template>

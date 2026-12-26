<script setup lang="ts">
import { Download, RefreshCw } from "@lucide/vue";
import { storeToRefs } from "pinia";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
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
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { formatBytes } from "@/lib/formatBytes";
import type { RemoteStatus } from "@/shared/remoteControl";
import { updateChangelogFor } from "@/shared/updates";
import { useUpdaterStore } from "@/stores/updater";
import RemotePausedDialog from "./RemotePausedDialog.vue";

const open = defineModel<boolean>("open", { default: false });
const { locale, t } = useI18n();
const updater = useUpdaterStore();
const { failure, percent, phase, progress, update } = storeToRefs(updater);
const isInstalling = computed(() => phase.value === "installing");
const isDownloading = computed(() => phase.value === "downloading");

// Unpacking follows the download and reports no progress of its own.
const downloadLabel = computed(() =>
  t(percent.value >= 100 ? "updater.preparing" : "updater.downloading"),
);

/** A patch is far smaller than the whole of Pine, so say how much it is. */
const downloadAmount = computed(() => {
  const amount = progress.value;
  if (!amount || amount.percent >= 100) return undefined;
  return [amount.transferredBytes, amount.totalBytes]
    .map((bytes) => formatBytes(bytes, locale.value))
    .join(" / ");
});

const changelog = computed(() =>
  update.value ? updateChangelogFor(update.value, locale.value) : "",
);

function handleOpenChanged(value: boolean): void {
  if (!value && isInstalling.value) return;
  open.value = value;
  // A download goes on without the dialog; the sidebar shows how far it is.
  if (!value && !isDownloading.value) void warnIfRemotePaused();
}

/** Kept after the warning closes, so its text stays while it fades out. */
const remoteOutdated = ref<RemoteStatus["outdated"]>();
const isRemotePausedOpen = ref(false);

/** Putting the update off can leave Remote Control paused, so say so. */
async function warnIfRemotePaused(): Promise<void> {
  const status = await window.pine?.getRemoteControl?.().catch(() => undefined);
  if (!status?.outdated || open.value) return;
  remoteOutdated.value = status.outdated;
  isRemotePausedOpen.value = true;
}

function updateAfterAll(): void {
  open.value = true;
  if (phase.value === "available") void updater.download();
}
</script>

<template>
  <Dialog :open="open" @update:open="handleOpenChanged">
    <DialogContent class="sm:max-w-xl" :show-close-button="!isInstalling">
      <DialogHeader>
        <DialogTitle>{{ t("updater.title") }}</DialogTitle>
        <DialogDescription>
          {{ t("updater.description", { version: update?.version }) }}
        </DialogDescription>
      </DialogHeader>

      <DialogScrollArea class="max-h-72">
        <div class="rounded-xl bg-muted/50 p-4">
          <MarkdownContent :source="changelog" final />
        </div>
      </DialogScrollArea>

      <div v-if="isDownloading" class="flex flex-col gap-2">
        <div class="flex items-center justify-between text-sm">
          <span>{{ downloadLabel }}</span>
          <span class="text-muted-foreground tabular-nums">
            <template v-if="downloadAmount">{{ downloadAmount }} · </template
            >{{ Math.round(percent) }}%
          </span>
        </div>
        <Progress :model-value="percent" />
      </div>

      <p
        v-if="phase === 'ready' && !failure"
        class="text-sm text-muted-foreground"
      >
        {{ t("updater.ready") }}
      </p>
      <p v-if="failure" class="text-sm text-destructive">
        {{
          t(
            failure.step === "install"
              ? "updater.failed"
              : "updater.downloadFailed",
          )
        }}
        {{ failure.message }}
        <template v-if="failure.step === 'download' && downloadAmount">
          {{ t("updater.keptDownload") }}
        </template>
      </p>

      <DialogFooter>
        <Button
          variant="outline"
          :disabled="isInstalling"
          @click="handleOpenChanged(false)"
        >
          {{ t(isDownloading ? "updater.background" : "updater.later") }}
        </Button>
        <Button v-if="phase === 'available'" @click="updater.download">
          <Download data-icon="inline-start" />
          {{ t("updater.download") }}
        </Button>
        <Button v-else-if="phase === 'ready'" @click="updater.install">
          <RefreshCw data-icon="inline-start" />
          {{ t("updater.restart") }}
        </Button>
        <Button v-else-if="isDownloading || isInstalling" disabled>
          <Spinner data-icon="inline-start" />
          {{ isInstalling ? t("updater.installing") : downloadLabel }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <RemotePausedDialog
    v-model:open="isRemotePausedOpen"
    :outdated="remoteOutdated"
    @update="updateAfterAll"
  />
</template>

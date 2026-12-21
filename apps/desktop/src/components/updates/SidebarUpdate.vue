<script setup lang="ts">
import { CircleAlert, Info, RefreshCw } from "@lucide/vue";
import { storeToRefs } from "pinia";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import UsageRing from "@/components/UsageRing.vue";
import { useUpdaterStore } from "@/stores/updater";

/**
 * The sidebar footer's line about an update: that there is one, how far its
 * download in the background is, and that it waits for a restart. It opens the
 * update dialog.
 */
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();
const { isChecking, phase, progress } = storeToRefs(useUpdaterStore());
const percent = computed(() => Math.round(progress.value));
/** Unpacking follows the download and reports no progress of its own. */
const isTransferring = computed(
  () => phase.value === "downloading" && progress.value < 100,
);
const label = computed(() => {
  switch (phase.value) {
    case "downloading":
      return t(
        isTransferring.value ? "updater.downloading" : "updater.preparing",
      );
    case "ready":
      return t("updater.readyShort");
    case "installing":
      return t("updater.installing");
    case "error":
      return t("updater.failedShort");
    default:
      return t("updater.available");
  }
});
</script>

<template>
  <SidebarMenu data-slot="sidebar-update">
    <SidebarMenuItem>
      <SidebarMenuButton
        class="ps-2 pe-1.5"
        :class="
          phase === 'error'
            ? 'text-destructive hover:text-destructive'
            : 'text-info hover:text-info'
        "
        data-testid="sidebar-update"
        aria-haspopup="dialog"
        :disabled="isChecking"
        @click="emit('open')"
      >
        <span
          class="flex size-5 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <UsageRing v-if="isTransferring" :percent="percent" class="size-4" />
          <Spinner
            v-else-if="phase === 'downloading' || phase === 'installing'"
          />
          <CircleAlert v-else-if="phase === 'error'" />
          <RefreshCw v-else-if="phase === 'ready'" />
          <Info v-else />
        </span>
        <span class="min-w-0 flex-1 truncate">{{ label }}</span>
        <span v-if="isTransferring" class="me-1.5 shrink-0 tabular-nums">
          {{ percent }}%
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  </SidebarMenu>
</template>

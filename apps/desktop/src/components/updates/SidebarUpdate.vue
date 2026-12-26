<script setup lang="ts">
import { Info, RefreshCw } from "@lucide/vue";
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
 * The sidebar footer's line about an update, above the account: how far its
 * download in the background is, and that it waits for a restart. It opens the
 * update dialog.
 */
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();
const { percent, phase } = storeToRefs(useUpdaterStore());
const roundedPercent = computed(() => Math.round(percent.value));
/** Unpacking follows the download and reports no progress of its own. */
const isTransferring = computed(
  () => phase.value === "downloading" && percent.value < 100,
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
    default:
      return t("updater.available");
  }
});
</script>

<template>
  <SidebarMenu data-slot="sidebar-update">
    <SidebarMenuItem>
      <SidebarMenuButton
        class="ps-2 pe-1.5 text-info hover:text-info"
        data-testid="sidebar-update"
        aria-haspopup="dialog"
        @click="emit('open')"
      >
        <!-- As large as the avatar below it. -->
        <span
          class="flex size-5 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <!-- The ring is drawn a little inside its box. -->
          <UsageRing
            v-if="isTransferring"
            :percent="roundedPercent"
            class="size-5.5!"
          />
          <Spinner
            v-else-if="phase === 'downloading' || phase === 'installing'"
          />
          <RefreshCw v-else-if="phase === 'ready'" />
          <Info v-else />
        </span>
        <span class="min-w-0 flex-1 truncate">{{ label }}</span>
        <span v-if="isTransferring" class="me-1.5 shrink-0 tabular-nums">
          {{ roundedPercent }}%
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  </SidebarMenu>
</template>

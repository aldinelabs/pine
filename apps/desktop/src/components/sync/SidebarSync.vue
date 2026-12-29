<script setup lang="ts">
import {
  CloudAlertIcon,
  CloudOffIcon,
  GitCompareArrowsIcon,
  LockIcon,
  SlidersHorizontalIcon,
} from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import UsageRing from "@/components/UsageRing.vue";
import { isSyncProblem } from "@/shared/accountSyncApi";
import { useAccountSyncStore } from "@/stores/accountSync";

/**
 * The sidebar footer's line about sync, above the account: the one thing that
 * matters most. It opens the details.
 */
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();
const sync = useAccountSyncStore();
const indicator = computed(() => sync.indicator);
const percent = computed(() =>
  indicator.value.kind === "syncing" ? indicator.value.percent : undefined,
);
const label = computed(() => {
  const current = indicator.value;
  switch (current.kind) {
    case "conflict":
      return t("sync.indicator.conflict", { count: current.count });
    case "error":
      return t(
        `sync.problem.${isSyncProblem(current.message) ? current.message : "failed"}`,
      );
    case "full":
    case "locked":
    case "settings":
    case "syncing":
      return t(`sync.indicator.${current.kind}`);
    default:
      return "";
  }
});
</script>

<template>
  <SidebarMenu data-slot="sidebar-sync">
    <SidebarMenuItem>
      <SidebarMenuButton
        class="ps-2 pe-1.5"
        :class="
          indicator.kind !== 'syncing' &&
          'text-amber-600 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-400'
        "
        data-testid="sidebar-sync"
        aria-haspopup="dialog"
        @click="emit('open')"
      >
        <!-- As large as the avatar below it. -->
        <span
          class="flex size-5 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <GitCompareArrowsIcon v-if="indicator.kind === 'conflict'" />
          <CloudAlertIcon v-else-if="indicator.kind === 'error'" />
          <CloudOffIcon v-else-if="indicator.kind === 'full'" />
          <LockIcon v-else-if="indicator.kind === 'locked'" />
          <SlidersHorizontalIcon v-else-if="indicator.kind === 'settings'" />
          <UsageRing
            v-else-if="percent !== undefined"
            :percent="percent"
            class="size-5!"
          />
          <Spinner v-else />
        </span>
        <span class="min-w-0 flex-1 truncate">{{ label }}</span>
        <span v-if="percent !== undefined" class="me-1.5 shrink-0 tabular-nums">
          {{ percent }}%
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  </SidebarMenu>
</template>

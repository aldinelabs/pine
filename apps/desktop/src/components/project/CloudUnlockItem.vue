<script setup lang="ts">
import { LockOpenIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useCloudUnlock } from "@/composables/useCloudUnlock";

/** Below Pine Cloud in the menu while it cannot open the private account. */
const emit = defineEmits<{ unlocked: [] }>();
const { t } = useI18n();
const { isUnlocking, unlock } = useCloudUnlock();

/** The menu stays open, since Pine Cloud can be chosen in it afterwards. */
async function allow(event: Event): Promise<void> {
  event.preventDefault();
  if (await unlock()) emit("unlocked");
}
</script>

<template>
  <DropdownMenuItem data-slot="cloud-unlock" @select="allow">
    <Spinner v-if="isUnlocking" />
    <LockOpenIcon v-else />
    <span class="flex min-w-0 flex-col gap-0.5">
      <span>{{ t("environments.unlock.title") }}</span>
      <span class="text-xs font-normal whitespace-normal text-muted-foreground">
        {{ t("environments.unlock.description") }}
      </span>
    </span>
  </DropdownMenuItem>
</template>

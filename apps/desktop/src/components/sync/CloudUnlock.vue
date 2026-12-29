<script setup lang="ts">
import { CloudIcon } from "@lucide/vue";
import { computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { useCloudUnlock } from "@/composables/useCloudUnlock";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useDeviceConversationsStore } from "@/stores/deviceConversations";

/** Offers to let Pine Cloud open the private account, while it cannot. */
const { t } = useI18n();
const sync = useAccountSyncStore();
const devices = useDeviceConversationsStore();
const { isUnlocking, unlock } = useCloudUnlock();
onMounted(() => devices.connect());

/** A device that is locked itself has nothing to give. */
const isOffered = computed(
  () => devices.cloud?.cloud?.isLocked === true && !sync.status?.isLocked,
);
</script>

<template>
  <Item v-if="isOffered" variant="outline" data-testid="cloud-unlock">
    <ItemMedia variant="icon"><CloudIcon /></ItemMedia>
    <ItemContent class="min-w-56">
      <ItemTitle>{{ t("environments.unlock.title") }}</ItemTitle>
      <ItemDescription class="line-clamp-none">
        {{ t("environments.unlock.description") }}
      </ItemDescription>
    </ItemContent>
    <ItemActions class="ml-auto">
      <Button
        type="button"
        variant="outline"
        size="sm"
        :disabled="isUnlocking"
        @click="unlock"
      >
        <Spinner v-if="isUnlocking" data-icon="inline-start" />
        {{ t("environments.unlock.allow") }}
      </Button>
    </ItemActions>
  </Item>
</template>

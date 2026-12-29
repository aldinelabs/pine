<script setup lang="ts">
import { ShieldAlertIcon } from "@lucide/vue";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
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
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { useSyncRequest } from "@/composables/useSyncRequest";
import { isWebClient } from "@/lib/clientRuntime";
import type { UntrustedKeyReason } from "@/shared/accountSync";
import { useAccountSyncStore } from "@/stores/accountSync";

/**
 * The account's key changed in a way this device cannot check: what happened,
 * and going on only if the person did it.
 */
const props = defineProps<{ reason: UntrustedKeyReason }>();
const { t } = useI18n();
const { isBusy, run } = useSyncRequest();
const sync = useAccountSyncStore();
/** Keys never leave the computer that runs Pine; Pine Cloud has only its page. */
const isWeb = computed(() => isWebClient() && !sync.isCloud);
const isConfirmOpen = ref(false);
/** What the dialog says is what is confirmed, whatever changes meanwhile. */
const confirming = ref<UntrustedKeyReason>(props.reason);

const texts = computed(() =>
  props.reason === "missing"
    ? {
        happened: t("preferences.sync.keyMissing"),
        meaning: t("preferences.sync.keyMissingMeaning"),
      }
    : {
        happened: t("preferences.sync.keyExposed"),
        meaning: t("preferences.sync.keyExposedMeaning"),
      },
);

function openConfirm(): void {
  confirming.value = props.reason;
  isConfirmOpen.value = true;
}

async function trust(): Promise<void> {
  const reason = confirming.value;
  if (!(await run((api) => api.trustKey(reason)))) return;
  toast.success(
    reason === "missing"
      ? t("preferences.sync.keyMissingDone")
      : t("preferences.sync.keyExposedDone"),
  );
}
</script>

<template>
  <Item variant="outline" role="alert" data-testid="sync-untrusted-key">
    <ItemMedia variant="icon">
      <ShieldAlertIcon class="text-amber-600 dark:text-amber-400" />
    </ItemMedia>
    <ItemContent class="min-w-0">
      <ItemTitle>{{ t("preferences.sync.keyTitle") }}</ItemTitle>
      <ItemDescription class="line-clamp-none">
        {{ texts.happened }}
      </ItemDescription>
      <ItemDescription class="line-clamp-none">
        {{ texts.meaning }}
      </ItemDescription>
      <ItemDescription class="line-clamp-none">
        {{ t("preferences.sync.keySafe") }}
      </ItemDescription>
      <ItemDescription v-if="isWeb" class="line-clamp-none">
        {{ t("preferences.sync.privateOnComputer") }}
      </ItemDescription>
    </ItemContent>
    <ItemFooter v-if="!isWeb" class="flex-wrap justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="sync-trust-key"
        :disabled="isBusy"
        @click="openConfirm"
      >
        {{ t("preferences.sync.keyMine") }}
      </Button>
      <Button
        type="button"
        size="sm"
        :disabled="isBusy"
        @click="sync.refresh()"
      >
        {{ t("preferences.sync.keyCheckAgain") }}
      </Button>
    </ItemFooter>
  </Item>

  <AlertDialog v-model:open="isConfirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("preferences.sync.keyConfirmTitle") }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            confirming === "missing"
              ? sync.hasProjects
                ? t("preferences.sync.keyMissingConfirm")
                : t("preferences.sync.keyMissingConfirmSettings")
              : t("preferences.sync.keyExposedConfirm")
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <AlertDialogAction
          variant="destructive"
          data-testid="sync-trust-key-confirm"
          @click="trust"
        >
          {{
            confirming === "missing"
              ? t("preferences.sync.keyMissingAction")
              : t("preferences.sync.keyExposedAction")
          }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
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
import type { RemoteStatus } from "@/shared/remoteControl";

const open = defineModel<boolean>("open", { default: false });
defineProps<{ outdated?: RemoteStatus["outdated"] }>();
const emit = defineEmits<{ update: [] }>();
const { t } = useI18n();
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent data-testid="pine-remote-paused">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("preferences.relayRemote.outdatedTitle") }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            t("preferences.relayRemote.outdatedDescription", {
              version: outdated?.installedVersion ?? "",
              page: outdated?.pageVersion ?? "",
            })
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("updater.later") }}</AlertDialogCancel>
        <AlertDialogAction
          data-testid="pine-remote-paused-update"
          @click="emit('update')"
        >
          {{ t("preferences.relayRemote.updatePine") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

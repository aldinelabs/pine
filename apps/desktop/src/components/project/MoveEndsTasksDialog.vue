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

/** Asked before a conversation leaves background tasks behind. */
const open = defineModel<boolean>("open", { default: false });
defineProps<{ continuesHere?: boolean }>();
const emit = defineEmits<{ confirm: [] }>();
const { t } = useI18n();
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("environments.tasks.title") }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            t(
              continuesHere
                ? "environments.synced.tasks"
                : "environments.tasks.description",
            )
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <AlertDialogAction @click="emit('confirm')">
          {{
            t(
              continuesHere
                ? "environments.synced.endTasks"
                : "environments.tasks.confirm",
            )
          }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

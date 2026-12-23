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
import { useAldineSignIn } from "@/composables/useAldineSignIn";
import { isDesktopClient } from "@/lib/clientRuntime";
import { useOctavoKeyNoticeStore } from "@/stores/octavoKeyNotice";

/** Asks someone with a saved Octavo key to sign in to an Aldine Account. */
const { t } = useI18n();
const store = useOctavoKeyNoticeStore();
const signIn = useAldineSignIn();
/** Signing in happens in the browser of Pine's own computer. */
const isDesktop = isDesktopClient();
</script>

<template>
  <AlertDialog
    :open="isDesktop && store.isOpen"
    @update:open="(open) => !open && store.dismiss()"
  >
    <AlertDialogContent data-testid="octavo-key-notice">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("preferences.octavo.moveToAccount.title") }}
        </AlertDialogTitle>
        <AlertDialogDescription class="flex flex-col gap-2">
          <span>{{ t("preferences.octavo.moveToAccount.description") }}</span>
          <span>{{ t("preferences.octavo.moveToAccount.details") }}</span>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>
          {{ t("models.octavoSetup.later") }}
        </AlertDialogCancel>
        <AlertDialogAction
          data-testid="octavo-key-notice-sign-in"
          @click="signIn"
        >
          {{ t("preferences.aldineAccount.signIn") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

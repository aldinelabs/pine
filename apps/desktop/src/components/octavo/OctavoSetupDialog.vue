<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { handleError } from "@/app/errors/errorHandler";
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
import { Spinner } from "@/components/ui/spinner";
import { useOctavoSetupStore } from "@/stores/octavoSetup";
import { useOnboardingStore } from "@/stores/onboarding";
import OctavoSetupRows from "./OctavoSetupRows.vue";

/**
 * Asks after signing in whether Pine should use Octavo's choice of models. The
 * first-run setup applies it instead and shows it on a step of its own.
 */
const { t } = useI18n();
const store = useOctavoSetupStore();
const onboarding = useOnboardingStore();

async function apply(): Promise<void> {
  try {
    await store.apply();
    toast.success(t("models.octavoSetup.applied"), { id: "octavo-setup" });
  } catch (error) {
    handleError(error, {
      id: "octavo-setup",
      title: t("models.octavoSetup.failed"),
      description: t("models.octavoSetup.failedDescription"),
    });
  }
}
</script>

<template>
  <AlertDialog
    :open="store.isOpen && !onboarding.isCovering"
    @update:open="(open) => !open && store.dismiss()"
  >
    <AlertDialogContent data-testid="octavo-setup">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t("models.octavoSetup.title") }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("models.octavoSetup.description") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <OctavoSetupRows class="max-h-[45vh] overflow-y-auto" />
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="store.isApplying">
          {{ t("models.octavoSetup.later") }}
        </AlertDialogCancel>
        <AlertDialogAction
          data-testid="octavo-setup-apply"
          :disabled="store.isApplying"
          @click.prevent="apply"
        >
          <Spinner v-if="store.isApplying" data-icon="inline-start" />
          {{ t("models.octavoSetup.apply") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

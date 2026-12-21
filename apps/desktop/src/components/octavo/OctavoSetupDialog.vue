<script setup lang="ts">
import { computed } from "vue";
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
import { useModelNotices } from "@/composables/useModelNotices";
import { useOctavoSetupStore } from "@/stores/octavoSetup";

/** Asks after signing in whether Pine should use Octavo's choice of models. */
const { t } = useI18n();
const store = useOctavoSetupStore();
const modelNotices = useModelNotices();

const rows = computed(() => {
  const setup = store.setup;
  return [
    { label: t("models.current"), model: setup?.chat },
    { label: t("preferences.utilityModel"), model: setup?.title },
    { label: t("preferences.approvalModel"), model: setup?.approval },
    { label: t("preferences.promptRewriteModel"), model: setup?.prompt },
    { label: t("preferences.liveTranslationModel"), model: setup?.translation },
    { label: t("preferences.imageModel"), model: setup?.image },
    { label: t("preferences.decisionsModel"), model: setup?.decisions },
  ].flatMap(({ label, model }) =>
    model
      ? [
          {
            label,
            name: model.name,
            notices: modelNotices(
              "usageMultiplier" in model || "retainsData" in model
                ? model
                : undefined,
            ),
          },
        ]
      : [],
  );
});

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
    :open="store.isOpen"
    @update:open="(open) => !open && store.dismiss()"
  >
    <AlertDialogContent data-testid="octavo-setup">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t("models.octavoSetup.title") }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("models.octavoSetup.description") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <dl class="flex max-h-[45vh] flex-col gap-2.5 overflow-y-auto text-sm">
        <div
          v-for="row in rows"
          :key="row.label"
          data-testid="octavo-setup-row"
        >
          <div class="flex items-baseline justify-between gap-4">
            <dt class="text-muted-foreground">{{ row.label }}</dt>
            <dd class="max-w-1/2 shrink-0 text-end font-medium">
              {{ row.name }}
            </dd>
          </div>
          <dd
            v-for="notice in row.notices"
            :key="notice"
            class="text-end text-xs text-balance text-muted-foreground"
          >
            {{ notice }}
          </dd>
        </div>
      </dl>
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

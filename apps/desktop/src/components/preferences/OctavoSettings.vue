<script setup lang="ts">
import { Trash2Icon } from "@lucide/vue";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import AldineAccountSettings from "@/components/octavo/AldineAccountSettings.vue";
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
  Field,
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { RETIRED_OCTAVO_PROVIDER_ID } from "@/shared/octavo";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";
import ConnectionReportsSetting from "./ConnectionReportsSetting.vue";
import OctavoInModelMenuSetting from "./OctavoInModelMenuSetting.vue";

/** The Aldine Account, what Pine tells Octavo, and the key of someone who used Octavo before it. */
const { t } = useI18n();
const modelsStore = useModelsStore();
const accountStore = useAldineAccountStore();
const isRemoveOpen = ref(false);
const isRemoving = ref(false);

async function removeKey(): Promise<void> {
  if (isRemoving.value) return;
  isRemoving.value = true;
  try {
    await modelsStore.logout(RETIRED_OCTAVO_PROVIDER_ID);
    isRemoveOpen.value = false;
  } catch (error) {
    handleError(error, {
      id: `provider.disconnect.${RETIRED_OCTAVO_PROVIDER_ID}`,
      title: t("errors.providerDisconnect.title"),
      description: t("errors.providerDisconnect.description"),
    });
  } finally {
    isRemoving.value = false;
  }
}
</script>

<template>
  <FieldGroup data-testid="octavo-settings">
    <template v-if="accountStore.isAvailable">
      <AldineAccountSettings />
      <FieldSeparator />
      <FieldSet>
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.connectionReports.group") }}
        </FieldLegend>
        <OctavoInModelMenuSetting />
        <ConnectionReportsSetting />
      </FieldSet>
      <FieldSeparator v-if="modelsStore.hasRetiredOctavoKey" />
    </template>
    <FieldSet v-if="modelsStore.hasRetiredOctavoKey" data-testid="octavo-key">
      <FieldLegend variant="label" class="text-xs text-muted-foreground">
        {{ t("preferences.octavo.keyGroup") }}
      </FieldLegend>
      <Field orientation="responsive">
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <FieldTitle>{{ t("preferences.octavo.keyUnnamed") }}</FieldTitle>
          <FieldDescription>
            {{ t("preferences.octavo.keyUnused") }}
          </FieldDescription>
        </div>
        <Button
          data-testid="octavo-remove-key"
          variant="outline"
          size="sm"
          class="shrink-0"
          aria-haspopup="dialog"
          @click="isRemoveOpen = true"
        >
          <Trash2Icon data-icon="inline-start" />
          {{ t("preferences.octavo.removeKey") }}
        </Button>
      </Field>
    </FieldSet>
  </FieldGroup>

  <AlertDialog v-model:open="isRemoveOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("preferences.octavo.removeKeyTitle") }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("preferences.octavo.removeKeyDescription") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="isRemoving">
          {{ t("common.cancel") }}
        </AlertDialogCancel>
        <AlertDialogAction
          data-testid="octavo-confirm-remove-key"
          variant="destructive"
          :disabled="isRemoving"
          @click.prevent="removeKey"
        >
          <Spinner v-if="isRemoving" data-icon="inline-start" />
          {{ t("preferences.octavo.removeKey") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { CloudAlertIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { usePlanFeature } from "@/composables/usePlanFeature";
import { useSyncRequest } from "@/composables/useSyncRequest";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { isSyncProblem } from "@/shared/accountSyncApi";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/** Why a project does not sync, with what can be done about it. */
const props = defineProps<{ message?: string; projectId?: string }>();
const { t } = useI18n();
const sync = useAccountSyncStore();
const { isBusy, run } = useSyncRequest();
const offer = useOctavoOfferStore();
const neededPlan = usePlanFeature("projectSync");
const problem = computed(() =>
  isSyncProblem(props.message) ? props.message : "failed",
);

function confirmDeletions(allow: boolean): void {
  const { projectId } = props;
  if (projectId) void run((api) => api.confirmDeletions({ projectId, allow }));
}
</script>

<template>
  <Item variant="muted" size="sm" role="status" data-testid="sync-problem">
    <ItemMedia variant="icon">
      <CloudAlertIcon class="text-amber-600 dark:text-amber-400" />
    </ItemMedia>
    <ItemContent class="min-w-0">
      <ItemTitle>
        {{
          projectId
            ? t(`sync.problem.${problem}`)
            : t("sync.details.settingsProblem")
        }}
      </ItemTitle>
      <ItemDescription class="line-clamp-none">
        {{ t(`sync.problemDetail.${problem}`) }}
        <template v-if="problem === 'needs-plan' && neededPlan">
          {{ neededPlan.notice }}
        </template>
      </ItemDescription>
    </ItemContent>
    <ItemFooter class="flex-wrap justify-start gap-2">
      <template v-if="problem === 'many-deletions' && projectId">
        <Button
          type="button"
          size="sm"
          data-testid="sync-restore-files"
          :disabled="isBusy"
          @click="confirmDeletions(false)"
        >
          {{ t("sync.project.restoreFiles") }}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="sync-allow-deletions"
          :disabled="isBusy"
          @click="confirmDeletions(true)"
        >
          {{ t("sync.project.allowDeletions") }}
        </Button>
      </template>
      <Button
        v-if="problem === 'needs-plan' && neededPlan"
        type="button"
        size="sm"
        data-testid="sync-view-plans"
        @click="offer.shown = neededPlan.plan"
      >
        {{ t("preferences.aldineAccount.viewPlans") }}
      </Button>
      <Button
        v-if="
          problem !== 'cloud-deleted' &&
          !(problem === 'many-deletions' && projectId)
        "
        type="button"
        variant="outline"
        size="sm"
        @click="sync.refresh()"
      >
        {{ t("sync.project.tryAgain") }}
      </Button>
    </ItemFooter>
  </Item>
</template>

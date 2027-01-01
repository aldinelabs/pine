<script setup lang="ts">
import { CloudIcon, LockIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldTitle } from "@/components/ui/field";
import { usePlanFeature } from "@/composables/usePlanFeature";
import { useSyncFormat } from "@/composables/useSyncFormat";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/** A project's sync on its edit page: how it is doing, and the way in. */
const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useI18n();
const { phase } = useSyncFormat();
const sync = useAccountSyncStore();
const account = useAldineAccountStore();
const offer = useOctavoOfferStore();
const neededPlan = usePlanFeature("projectSync");
void sync.connect();
void account.connect().then(() => account.loadUsage());
const status = computed(() => sync.projectStatus(props.projectId));
/** One that does not sync yet, on a plan that cannot. */
const needed = computed(() => (status.value ? undefined : neededPlan.value));

function viewPlans(plan: string): void {
  emit("leave");
  offer.shown = plan;
}

function open(): void {
  // Signing in is on the Sync page, which this dialog would cover.
  if (!sync.openProjectOrSignIn(props.projectId)) emit("leave");
}
</script>

<template>
  <Field
    v-if="sync.hasProjects"
    orientation="horizontal"
    data-testid="project-sync"
  >
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle>{{ t("sync.project.label") }}</FieldTitle>
      <FieldDescription>
        {{
          needed
            ? needed.notice
            : !status
              ? t("sync.project.off")
              : status.conflicts > 0
                ? t("sync.indicator.conflict", { count: status.conflicts })
                : phase(status)
        }}
      </FieldDescription>
    </div>
    <Button
      v-if="needed"
      type="button"
      variant="outline"
      size="sm"
      class="shrink-0"
      data-testid="project-sync-plans"
      @click="viewPlans(needed.plan)"
    >
      <LockIcon data-icon="inline-start" />
      {{ t("preferences.aldineAccount.viewPlans") }}
    </Button>
    <Button
      v-else
      type="button"
      variant="outline"
      size="sm"
      class="shrink-0"
      data-testid="project-sync-open"
      @click="open"
    >
      <CloudIcon data-icon="inline-start" />
      {{ status ? t("sync.details.manage") : t("sync.project.setUp") }}
    </Button>
  </Field>
</template>

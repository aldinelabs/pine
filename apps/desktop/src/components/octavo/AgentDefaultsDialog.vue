<script setup lang="ts">
import { ArrowRightIcon } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type {
  AgentDefaultId,
  AgentDefaultOffer,
  AgentDefaultValue,
} from "@/shared/agentDefaults";
import { syncedSettingLabel } from "@/shared/syncedSettings";
import { useAgentDefaultsStore } from "@/stores/agentDefaults";
import { useOctavoSetupStore } from "@/stores/octavoSetup";
import { useOnboardingStore } from "@/stores/onboarding";

/** Asks whether new defaults replace what the person had chosen. */
const { t } = useI18n();
const store = useAgentDefaultsStore();
const octavoSetup = useOctavoSetupStore();
const onboarding = useOnboardingStore();
store.connect();

/** Kept while the dialog closes, so that its text does not go first. */
const shown = ref<AgentDefaultOffer[]>([]);
watch(
  () => store.offers,
  (offers) => {
    if (offers.length > 0) shown.value = offers;
  },
  { immediate: true },
);
/** After the first run, and one question at a time. */
const isOpen = computed(
  () =>
    store.offers.length > 0 && !onboarding.isCovering && !octavoSetup.isOpen,
);

const VALUES: Readonly<Record<string, string>> = {
  "approvalStrategy.model": "preferences.autoApprovalModel",
  "approvalStrategy.decisions": "preferences.autoApprovalDecisions",
  "contextCompactionStrategy.passive": "preferences.contextCompactionPassive",
  "contextCompactionStrategy.recommended":
    "preferences.contextCompactionRecommended",
  "contextCompactionRoute.model": "preferences.contextCompactionRouteModel",
  "contextCompactionRoute.semantic":
    "preferences.contextCompactionRouteSemantic",
};
function labelOf(id: AgentDefaultId): string {
  const key = syncedSettingLabel(
    id === "approvalStrategy" ? "autoApproval" : id,
  );
  return key ? t(key) : id;
}
function textOf(id: AgentDefaultId, value: AgentDefaultValue): string {
  if (typeof value === "boolean")
    return t(value ? "agentDefaults.on" : "agentDefaults.off");
  const key = VALUES[`${id}.${value}`];
  return key ? t(key) : value;
}

const using = ref<boolean>();
async function answer(use: boolean): Promise<void> {
  using.value = use;
  try {
    await store.answer(use);
  } catch (error) {
    handleError(error, {
      id: "agent-defaults.answer",
      title: t("agentDefaults.failed"),
    });
  } finally {
    using.value = undefined;
  }
}
</script>

<template>
  <!-- Only an answer closes it: a stray Escape must not decide. -->
  <AlertDialog :open="isOpen">
    <AlertDialogContent data-testid="agent-defaults">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t("agentDefaults.title") }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("agentDefaults.description") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <dl class="flex max-h-[45vh] flex-col gap-3 overflow-y-auto text-sm">
        <div
          v-for="offer in shown"
          :key="offer.id"
          class="flex flex-col gap-0.5"
          data-testid="agent-defaults-row"
        >
          <dt class="text-muted-foreground">{{ labelOf(offer.id) }}</dt>
          <dd class="flex flex-wrap items-center gap-x-2">
            <span>
              <span class="sr-only">{{ t("agentDefaults.now") }}</span>
              {{ textOf(offer.id, offer.own) }}
            </span>
            <ArrowRightIcon
              class="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span class="font-medium">
              <span class="sr-only">{{ t("agentDefaults.new") }}</span>
              {{ textOf(offer.id, offer.offered) }}
            </span>
          </dd>
        </div>
      </dl>
      <AlertDialogFooter>
        <Button
          type="button"
          variant="outline"
          :disabled="store.isAnswering"
          data-testid="agent-defaults-keep"
          @click="answer(false)"
        >
          <Spinner v-if="using === false" data-icon="inline-start" />
          {{ t("agentDefaults.keep") }}
        </Button>
        <Button
          type="button"
          :disabled="store.isAnswering"
          data-testid="agent-defaults-use"
          @click="answer(true)"
        >
          <Spinner v-if="using" data-icon="inline-start" />
          {{ t("agentDefaults.use") }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

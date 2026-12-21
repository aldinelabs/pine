<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import { FieldTitle } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/** The plan's allowance nearest to being used up, for the context popover. */
const { locale, t } = useI18n();
const store = useAldineAccountStore();
const { formatPercent, allowanceName, allowancePeriod, allowanceParts } =
  useOctavoAllowanceFormat();
const { formatResetShort, formatResetFull } = useOctavoResetFormat();

const shown = computed(() =>
  store.isPlanClosed
    ? undefined
    : [...(store.usage?.windows ?? [])].sort(
        (a, b) => b.usedPercent - a.usedPercent,
      )[0],
);
/** A conversation can keep the account's model after signing out. */
const problem = computed(
  () =>
    store.usageProblem ??
    (store.status && !store.isSignedIn
      ? "signed-out"
      : store.isPlanClosed
        ? "plan-closed"
        : null),
);
const resetAt = computed(() => shown.value?.resetsAt ?? undefined);
const details = computed(() =>
  shown.value
    ? [allowanceName(shown.value.id), formatResetShort(resetAt.value)]
        .filter(Boolean)
        .join(" · ")
    : "",
);
/** Only for someone who has some: they pay once the allowance is used up. */
const credits = computed(() =>
  store.usage?.credits
    ? t("preferences.aldineAccount.creditsLeftCount", {
        count: new Intl.NumberFormat(locale.value).format(store.usage.credits),
      })
    : undefined,
);
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-baseline justify-between gap-4">
      <FieldTitle class="block min-w-0 truncate">
        {{ t("project.composer.contextUsage.octavo") }}
      </FieldTitle>
      <span
        v-if="shown"
        data-testid="octavo-allowance-percent"
        class="shrink-0 font-medium tabular-nums"
        :class="shown.usedPercent >= 100 ? 'text-destructive' : ''"
      >
        {{ formatPercent(shown.usedPercent) }}
      </span>
      <Skeleton v-else-if="!problem" class="h-5 w-12" />
    </div>
    <template v-if="shown">
      <OctavoUsageBar
        :spent="shown.usedPercent"
        :limit="100"
        :reset-period="allowancePeriod(shown.id)"
        :reset-at="resetAt"
        :start-at="shown.startsAt"
        :parts="allowanceParts(shown.id)"
        :label="t('project.composer.contextUsage.octavo')"
        class="h-1.5"
      />
      <span
        data-testid="octavo-allowance-details"
        class="text-muted-foreground block text-sm whitespace-normal"
        :title="formatResetFull({ resetAt })"
      >
        {{ details }}
      </span>
      <span
        v-if="credits"
        data-testid="octavo-allowance-credits"
        class="text-muted-foreground block text-sm whitespace-normal tabular-nums"
      >
        {{ credits }}
      </span>
    </template>
    <template v-else-if="!problem">
      <Skeleton class="h-1.5 w-full" />
      <Skeleton class="h-5 w-32" />
    </template>
    <span
      v-if="problem"
      data-testid="octavo-allowance-problem"
      class="text-muted-foreground block text-sm whitespace-normal"
    >
      {{ t(`preferences.aldineAccount.problem.${problem}`) }}
    </span>
  </div>
</template>

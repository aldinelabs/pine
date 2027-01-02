<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import OctavoUsageBreakdown from "@/components/octavo/OctavoUsageBreakdown.vue";
import { FieldDescription } from "@/components/ui/field";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import type { OctavoAllowanceWindow } from "@/shared/aldineAccount";

/** One allowance of the plan, or a test model's: the share used, a bar in the colours of what it was used for, and when it returns. */
const props = defineProps<{
  id: string;
  allowance: Omit<OctavoAllowanceWindow, "id">;
  /** Instead of the period's. */
  name?: string;
  /** A single amount that never comes back. */
  isOneTime?: boolean;
  /** A trial's: it ends with it, and the next one is another plan's. */
  ends?: boolean;
  /** Usage goes on with credits once the allowance is used up. */
  hasCredits?: boolean;
}>();

const { t } = useI18n();
const { formatPercent, allowanceName, allowancePeriod, allowanceParts } =
  useOctavoAllowanceFormat();
const { formatResetTime, formatResetShort, formatResetFull } =
  useOctavoResetFormat();

const label = computed(() => props.name ?? allowanceName(props.id));
const resetAt = computed(() => props.allowance.resetsAt ?? undefined);
const isUsedUp = computed(() => props.allowance.usedPercent >= 100);
</script>

<template>
  <div class="flex flex-col gap-1.5 text-sm">
    <div class="flex items-baseline justify-between gap-4">
      <span class="min-w-0 truncate" :title="label">{{ label }}</span>
      <span
        class="shrink-0 tabular-nums"
        :class="isUsedUp ? 'text-destructive' : ''"
      >
        {{
          t("preferences.aldineAccount.used", {
            percent: formatPercent(allowance.usedPercent),
          })
        }}
      </span>
    </div>
    <OctavoUsageBar
      :spent="allowance.usedPercent"
      :limit="100"
      :reset-period="allowancePeriod(id)"
      :reset-at="resetAt"
      :start-at="allowance.startsAt"
      :parts="allowanceParts(id)"
      :label="label"
      class="h-1.5"
    >
      <template v-if="allowance.breakdown?.length" #default>
        <OctavoUsageBreakdown
          :breakdown="allowance.breakdown"
          :used-percent="allowance.usedPercent"
        />
      </template>
    </OctavoUsageBar>
    <FieldDescription class="mt-0.5 tabular-nums">
      <span
        class="block"
        :title="ends ? undefined : formatResetFull({ resetAt })"
      >
        {{
          isOneTime
            ? t("preferences.aldineAccount.oneTimeLimit")
            : ends && resetAt
              ? t("preferences.aldineAccount.trial.allowanceEnds", {
                  date: formatResetTime(resetAt),
                })
              : (formatResetShort(resetAt) ?? "&nbsp;")
        }}
      </span>
      <span v-if="isUsedUp" class="block">
        {{
          t(
            hasCredits
              ? "preferences.aldineAccount.creditsInUse"
              : "preferences.aldineAccount.limitReached",
          )
        }}
      </span>
    </FieldDescription>
  </div>
</template>

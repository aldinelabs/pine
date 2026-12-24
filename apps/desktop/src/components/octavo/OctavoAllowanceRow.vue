<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import OctavoUsageBreakdown from "@/components/octavo/OctavoUsageBreakdown.vue";
import { FieldDescription } from "@/components/ui/field";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import type { OctavoAllowanceWindow } from "@/shared/aldineAccount";

/** One allowance of the plan, or a test model's: the share used, a bar, when it returns, and what it was used for. */
const props = defineProps<{
  id: string;
  allowance: Omit<OctavoAllowanceWindow, "id">;
  /** Instead of the period's. */
  name?: string;
  /** A single amount that never comes back. */
  isOneTime?: boolean;
  /** Usage goes on with credits once the allowance is used up. */
  hasCredits?: boolean;
}>();

const { t } = useI18n();
const { formatPercent, allowanceName, allowancePeriod, allowanceParts } =
  useOctavoAllowanceFormat();
const { formatResetShort, formatResetFull } = useOctavoResetFormat();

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
    />
    <div class="mt-0.5 flex items-baseline justify-between gap-4">
      <FieldDescription class="shrink-0 tabular-nums">
        <span class="block" :title="formatResetFull({ resetAt })">
          {{
            isOneTime
              ? t("preferences.aldineAccount.oneTimeLimit")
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
      <OctavoUsageBreakdown
        v-if="allowance.breakdown?.length"
        :breakdown="allowance.breakdown"
        class="justify-end"
      />
    </div>
  </div>
</template>

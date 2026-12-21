<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import { FieldDescription } from "@/components/ui/field";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import type { OctavoAllowanceWindow } from "@/shared/aldineAccount";

/** One allowance of the plan: the share used, a bar, when it returns, and what it was used for. */
const props = defineProps<{
  id: string;
  allowance: OctavoAllowanceWindow;
  /** Usage goes on with credits once the allowance is used up. */
  hasCredits?: boolean;
}>();

const { t } = useI18n();
const { formatPercent, allowanceName, allowancePeriod } =
  useOctavoAllowanceFormat();
const { formatResetShort, formatResetFull } = useOctavoResetFormat();

const name = computed(() => allowanceName(props.id));
const resetAt = computed(() => props.allowance.resetsAt ?? undefined);
const isUsedUp = computed(() => props.allowance.usedPercent >= 100);
</script>

<template>
  <div class="flex flex-col gap-1.5 text-sm">
    <div class="flex items-baseline justify-between gap-4">
      <span class="min-w-0 truncate" :title="name">{{ name }}</span>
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
      :label="name"
      class="h-1.5"
    />
    <FieldDescription
      class="flex justify-between gap-4 whitespace-nowrap tabular-nums"
    >
      <span class="min-w-0 truncate" :title="formatResetFull({ resetAt })">
        {{ formatResetShort(resetAt) ?? "&nbsp;" }}
      </span>
      <span v-if="isUsedUp" class="min-w-0 truncate">
        {{
          t(
            hasCredits
              ? "preferences.aldineAccount.creditsInUse"
              : "preferences.aldineAccount.limitReached",
          )
        }}
      </span>
    </FieldDescription>
    <div
      v-if="allowance.breakdown?.length"
      data-testid="octavo-usage-breakdown"
      class="mt-1.5 flex flex-col gap-1.5"
    >
      <!-- Shares of what was used, so they do not add up to the bar above. -->
      <span>{{ t("preferences.aldineAccount.breakdown") }}</span>
      <dl class="flex flex-col gap-1 text-muted-foreground">
        <div
          v-for="{ kind, share } in allowance.breakdown"
          :key="kind"
          class="flex justify-between gap-4"
        >
          <dt>{{ t(`preferences.aldineAccount.usageKind.${kind}`) }}</dt>
          <dd class="shrink-0 tabular-nums">
            {{ share < 1 ? `<${formatPercent(1)}` : formatPercent(share) }}
          </dd>
        </div>
      </dl>
    </div>
  </div>
</template>

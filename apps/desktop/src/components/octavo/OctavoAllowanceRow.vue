<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import { Badge } from "@/components/ui/badge";
import { FieldDescription } from "@/components/ui/field";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import type {
  OctavoAllowanceWindow,
  OctavoUsageShare,
} from "@/shared/aldineAccount";

/** One allowance of the plan: the share used, a bar, when it returns, and what it was used for. */
const props = defineProps<{
  id: string;
  allowance: OctavoAllowanceWindow;
  /** Usage goes on with credits once the allowance is used up. */
  hasCredits?: boolean;
}>();

/** One for each kind, so that it keeps its colour whatever its place. */
const KIND_COLORS: Record<OctavoUsageShare["kind"], string> = {
  chat: "bg-sky-500/15 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200",
  image:
    "bg-violet-500/15 text-violet-800 dark:bg-violet-400/25 dark:text-violet-200",
  video: "bg-pink-500/15 text-pink-800 dark:bg-pink-400/20 dark:text-pink-200",
  decisions:
    "bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200",
  search:
    "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200",
  extract:
    "bg-teal-500/15 text-teal-800 dark:bg-teal-400/20 dark:text-teal-200",
  other: "",
};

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
    <div class="mt-0.5 flex items-baseline justify-between gap-4">
      <FieldDescription class="shrink-0 tabular-nums">
        <span class="block" :title="formatResetFull({ resetAt })">
          {{ formatResetShort(resetAt) ?? "&nbsp;" }}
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
      <!-- Shares of what was used, so they do not add up to the bar above. -->
      <dl
        v-if="allowance.breakdown?.length"
        data-testid="octavo-usage-breakdown"
        class="flex min-w-0 flex-wrap justify-end gap-1.5"
        :title="t('preferences.aldineAccount.breakdown')"
        :aria-label="t('preferences.aldineAccount.breakdown')"
      >
        <Badge
          v-for="{ kind, share } in allowance.breakdown"
          :key="kind"
          as="div"
          variant="secondary"
          class="gap-1.5"
          :class="KIND_COLORS[kind]"
        >
          <dt>{{ t(`preferences.aldineAccount.usageKind.${kind}`) }}</dt>
          <dd class="tabular-nums">
            {{ share < 1 ? `<${formatPercent(1)}` : formatPercent(share) }}
          </dd>
        </Badge>
      </dl>
    </div>
  </div>
</template>

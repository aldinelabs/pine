<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { octavoElapsedPercent } from "@/lib/octavoPeriod";
import type { OctavoPlanUsage } from "@/shared/aldineAccount";

/** The plan's allowances in detail, for the sidebar account's tooltip; the row itself has the name and plan. */
const props = defineProps<{
  usage: OctavoPlanUsage;
}>();

const HOUR_MS = 3_600_000;
const { locale, t } = useI18n();
const { formatPercent, allowanceName, allowancePeriod, allowanceParts } =
  useOctavoAllowanceFormat();

const formatDay = (at: string) =>
  new Intl.DateTimeFormat(locale.value, {
    month: "short",
    day: "numeric",
  }).format(new Date(at));

function timeLeft(at: string): string | undefined {
  const hours = (Date.parse(at) - Date.now()) / HOUR_MS;
  if (!(hours > 0)) return undefined;
  const format = new Intl.RelativeTimeFormat(locale.value);
  if (hours >= 24) return format.format(Math.floor(hours / 24), "day");
  if (hours >= 1) return format.format(Math.floor(hours), "hour");
  return format.format(Math.ceil(hours * 60), "minute");
}

// The card is made anew each time it opens, so its times are those of now.
const allowances = computed(() =>
  props.usage.windows.map((allowance) => {
    const { id, usedPercent, startsAt: startAt } = allowance;
    const resetAt = allowance.resetsAt ?? undefined;
    const resetPeriod = allowancePeriod(id);
    const projected = octavoElapsedPercent(
      { resetPeriod, resetAt, startAt },
      Date.now(),
    );
    return {
      id,
      usedPercent,
      bar: { resetPeriod, resetAt, startAt, parts: allowanceParts(id) },
      name: allowanceName(id),
      projected: projected === undefined ? undefined : formatPercent(projected),
      reset: resetAt
        ? [formatDay(resetAt), timeLeft(resetAt)].filter(Boolean).join(" · ")
        : undefined,
    };
  }),
);
const credits = computed(() =>
  props.usage.credits
    ? t("preferences.aldineAccount.creditsLeftCount", {
        count: new Intl.NumberFormat(locale.value).format(props.usage.credits),
      })
    : undefined,
);
</script>

<template>
  <!-- A tooltip has the page's colours the other way round, so what is drawn in it does too. -->
  <div
    class="flex flex-col gap-2 [--foreground:var(--background)] [--muted-foreground:color-mix(in_oklch,var(--background)_70%,transparent)] [--primary:var(--background)]"
    data-testid="octavo-usage-card"
  >
    <div
      v-for="allowance in allowances"
      :key="allowance.id"
      class="flex flex-col gap-2"
    >
      <div class="flex items-baseline justify-between gap-4">
        <span class="min-w-0 truncate">{{ allowance.name }}</span>
        <span
          class="shrink-0 tabular-nums"
          :class="allowance.usedPercent >= 100 ? 'text-destructive' : ''"
        >
          {{
            t("preferences.aldineAccount.used", {
              percent: formatPercent(allowance.usedPercent),
            })
          }}
        </span>
      </div>
      <OctavoUsageBar
        v-bind="allowance.bar"
        :spent="allowance.usedPercent"
        :limit="100"
        :label="allowance.name"
        class="h-1.5"
      />
      <dl
        class="text-muted-foreground flex flex-col gap-1 text-xs tabular-nums [&>div]:flex [&>div]:justify-between [&>div]:gap-4"
      >
        <div v-if="allowance.projected">
          <dt class="flex items-center gap-1.5">
            <!-- The bar's line, as its legend. -->
            <span
              class="bg-foreground h-2.5 w-0.5 shrink-0 rounded-full"
              aria-hidden="true"
            />
            {{ t("preferences.aldineAccount.usageCard.projected") }}
          </dt>
          <dd class="text-end">{{ allowance.projected }}</dd>
        </div>
        <div v-if="allowance.reset">
          <dt class="shrink-0">
            {{ t("preferences.aldineAccount.usageCard.reset") }}
          </dt>
          <dd class="text-end">{{ allowance.reset }}</dd>
        </div>
      </dl>
    </div>
    <span v-if="credits" class="text-muted-foreground text-xs tabular-nums">
      {{ credits }}
    </span>
  </div>
</template>

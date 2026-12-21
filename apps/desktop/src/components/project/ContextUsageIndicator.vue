<script setup lang="ts">
import { ChevronRightIcon } from "@lucide/vue";
import { useIntervalFn, useNow } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import HelpGuideButton from "@/components/help/HelpGuideButton.vue";
import OctavoAllowanceSummary from "@/components/octavo/OctavoAllowanceSummary.vue";
import OctavoLimitsMenu from "@/components/octavo/OctavoLimitsMenu.vue";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import { isDeepSeekModel, isDeepSeekPeakTime } from "@/lib/deepseekPeakHours";
import { formatTokenCount } from "@/lib/format-token-count";
import {
  findOctavoModelBudget,
  OCTAVO_ACCOUNT_PROVIDER_ID,
  OCTAVO_PROVIDER_ID,
  type OctavoLimit,
} from "@/shared/octavo";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useAppearanceStore } from "@/stores/appearance";
import { useCurrencyStore } from "@/stores/currency";
import { useModelsStore } from "@/stores/models";
import { octavoUsedPercent, useOctavoStore } from "@/stores/octavo";
import { useSessionStore } from "@/stores/session";

const { t } = useI18n();
const { formatResetFull, formatResetShort, formatWindow } =
  useOctavoResetFormat();
const sessionStore = useSessionStore();
const { activeSession, contextUsage: usage } = storeToRefs(sessionStore);
const currencyStore = useCurrencyStore();
const appearanceStore = useAppearanceStore();
const isCompacting = ref(false);

/** A menu separator's look: edge to edge across the popover's padding. */
const DIVIDER_CLASS =
  "bg-border/50 -mx-1.5 my-1.5 data-[orientation=horizontal]:w-auto";
const isOpen = ref(false);

onMounted(() => {
  void currencyStore.load();
  void accountStore.connect();
});

const modelsStore = useModelsStore();
const octavoStore = useOctavoStore();
const accountStore = useAldineAccountStore();
const usesAccount = computed(
  () =>
    modelsStore.selectionFor(activeSession.value?.id)?.providerId ===
    OCTAVO_ACCOUNT_PROVIDER_ID,
);
watch(
  [isOpen, usesAccount, () => accountStore.isSignedIn],
  ([open, account]) => {
    if (open && account) void accountStore.loadUsage();
  },
);
/** Octavo's limit only concerns a conversation that spends from it. */
const usesOctavo = computed(
  () =>
    modelsStore.selectionFor(activeSession.value?.id)?.providerId ===
    OCTAVO_PROVIDER_ID,
);
watch([isOpen, usesOctavo], ([open, octavo]) => {
  if (open && octavo) void octavoStore.load();
});

const now = useNow({
  scheduler: (callback) => useIntervalFn(callback, 15_000),
});
/**
 * The conversation's model costs more at this time of day, except through an
 * account: Octavo charges DeepSeek's lower price at every hour.
 */
const isPeakTime = computed(() => {
  const sessionId = activeSession.value?.id;
  return (
    !usesAccount.value &&
    isDeepSeekModel(
      modelsStore.selectionFor(sessionId)?.modelId,
      modelsStore.selectedModelFor(sessionId)?.name,
    ) &&
    isDeepSeekPeakTime(now.value)
  );
});

/**
 * Every limit this conversation's requests count towards. Among equally used
 * ones the earlier is shown: the key's own stop every model, and the window
 * that resets last holds it back longest.
 */
const octavoLimits = computed(() => {
  const { modelBudgets = [], budgetWindows = [] } = octavoStore.usage ?? {};
  const total = octavoStore.totalLimit;
  const modelId = modelsStore.selectionFor(activeSession.value?.id)?.modelId;
  const budget = modelId
    ? findOctavoModelBudget(modelBudgets, modelId)
    : undefined;
  const limits: { name: string; limit: OctavoLimit; isModel?: boolean }[] = [];
  if (total)
    limits.push({ name: t("preferences.octavo.wholeKey"), limit: total });
  for (const window of [...budgetWindows].sort((a, b) =>
    (b.resetAt ?? "").localeCompare(a.resetAt ?? ""),
  ))
    limits.push({
      name: t("preferences.octavo.window", {
        period: formatWindow(window.resetPeriod),
      }),
      limit: window,
    });
  if (budget)
    limits.push({
      name: t("preferences.octavo.currentModel"),
      limit: budget,
      isModel: true,
    });
  return limits;
});

/** The limit nearest to being used up; undefined when none applies here. */
const octavoShown = computed(() => {
  const used = ({ limit }: { limit: OctavoLimit }) =>
    octavoUsedPercent(limit.spent, limit.limit);
  return [...octavoLimits.value].sort((a, b) => used(b) - used(a))[0];
});
const octavoShownLimit = computed(() => octavoShown.value?.limit);

/** What the row shows; the amount used and the limit are of the same thing. */
const octavoFigures = computed(() => {
  const current = octavoStore.usage;
  if (!current) return null;
  const shown = octavoShownLimit.value;
  const { spent, resetPeriod, resetAt } = shown ?? current;
  const isTotalAlone =
    octavoLimits.value.length === 1 && shown === octavoStore.totalLimit;
  const details = [
    isTotalAlone ? undefined : octavoShown.value?.name,
    // Without a limit on the key its date resets nothing shown here.
    shown || !octavoStore.hasOnlyModelBudgets
      ? formatResetShort(resetAt)
      : undefined,
  ];
  return {
    spent,
    limit: shown?.limit,
    resetPeriod,
    resetAt,
    isLimitReached:
      shown !== undefined && octavoUsedPercent(spent, shown.limit) >= 100,
    details: details.filter(Boolean).join(" · "),
  };
});

/** The separate limits that open from the block, unless it shows them all. */
const octavoMenu = computed(() => {
  const { modelBudgets = [], budgetWindows = [] } = octavoStore.usage ?? {};
  const total =
    octavoShownLimit.value === octavoStore.totalLimit
      ? undefined
      : octavoStore.totalLimit;
  const isRepeat =
    modelBudgets.length === 0 &&
    budgetWindows.length <= (octavoStore.totalLimit ? 0 : 1);
  return isRepeat
    ? undefined
    : { budgets: modelBudgets, windows: budgetWindows, total };
});

const RING_RADIUS = 8;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Integer percentage shown next to the ring; ? while unknown. */
const usagePercentText = computed(() =>
  usage.value?.percent == null ? "0" : usage.value.percent.toFixed(0),
);

/** 0–1 clamped ring fill fraction. */
const usageFraction = computed(() => {
  const percent = usage.value?.percent;
  if (percent == null) return 0;
  return Math.min(1, Math.max(0, percent / 100));
});

const ringDashOffset = computed(
  () => RING_CIRCUMFERENCE * (1 - usageFraction.value),
);

const costLimit = computed(() => sessionStore.activeCostLimit);

/** 0–100 share of the cost limit spent; null without a limit. */
const costPercent = computed(() => {
  if (costLimit.value == null || !usage.value) return null;
  return Math.min(100, (usage.value.cost / costLimit.value) * 100);
});

const limitReached = computed(
  () => costPercent.value != null && costPercent.value >= 100,
);

const usageToneClass = computed(() => {
  const percent = usage.value?.percent;
  return (percent != null && percent >= 80) || limitReached.value
    ? "text-destructive"
    : "text-muted-foreground";
});

/** The limit as typed, in the display currency. */
function draftFor(limitUsd: number | null): string {
  return limitUsd == null
    ? ""
    : String(Number(currencyStore.fromUsd(limitUsd).toFixed(2)));
}

const limitDraft = ref("");
watch(
  [costLimit, () => currencyStore.currency, () => currencyStore.rates],
  () => {
    limitDraft.value = draftFor(costLimit.value);
  },
  { immediate: true },
);

function commitLimit(): void {
  const value = Number.parseFloat(limitDraft.value);
  sessionStore.setActiveCostLimit(
    Number.isFinite(value) && value > 0 ? currencyStore.toUsd(value) : null,
  );
  limitDraft.value = draftFor(costLimit.value);
}

/** A round starting limit, about five US dollars in the display currency. */
function defaultLimitUsd(): number {
  const amount = currencyStore.fromUsd(5);
  const magnitude = 10 ** Math.floor(Math.log10(amount));
  return currencyStore.toUsd(
    Math.max(1, Math.round(amount / magnitude) * magnitude),
  );
}

function toggleLimit(enabled: boolean): void {
  sessionStore.setActiveCostLimit(enabled ? defaultLimitUsd() : null);
  limitDraft.value = draftFor(costLimit.value);
}

const usedTokensText = computed(() =>
  usage.value?.tokens == null
    ? t("project.composer.contextUsage.unknown")
    : usage.value.tokens.toLocaleString("en-US"),
);

const contextWindowText = computed(() =>
  usage.value
    ? formatTokenCount(usage.value.contextWindow)
    : t("project.composer.contextUsage.unknown"),
);

const precisePercentText = computed(() =>
  usage.value?.percent == null
    ? t("project.composer.contextUsage.unknown")
    : `${usage.value.percent.toFixed(1)}%`,
);

const costText = computed(() =>
  usage.value
    ? currencyStore.format(usage.value.cost)
    : t("project.composer.contextUsage.unknown"),
);

/**
 * Session cost beside the percentage, unless turned off in Preferences.
 * Hidden while nothing has been charged:
 * Pi reports 0 both before the first priced reply and for models without
 * pricing (local or custom models), and "$0.00" would read as "free".
 */
const triggerCostText = computed(() => {
  if (!appearanceStore.showCost) return null;
  const cost = usage.value?.cost ?? 0;
  if (!(cost > 0)) return null;
  const minimum = currencyStore.toUsd(0.01);
  return cost < minimum
    ? `<${currencyStore.format(minimum, 2)}`
    : currencyStore.format(cost, 2);
});

/**
 * The trigger's accessible name carries the percentage and cost too: a
 * narrow composer footer hides them from view.
 */
const triggerLabel = computed(() =>
  [
    t("project.composer.contextUsage.label"),
    `${usagePercentText.value}%`,
    triggerCostText.value,
    triggerCostText.value && isPeakTime.value
      ? t("project.composer.contextUsage.peak")
      : null,
  ]
    .filter(Boolean)
    .join(", "),
);

const cacheHitRateText = computed(() =>
  usage.value?.cacheHitRate == null
    ? t("project.composer.contextUsage.unknown")
    : `${usage.value.cacheHitRate.toFixed(1)}%`,
);

/** Marked as an estimate; a decimal only where it makes a difference. */
const responseSpeedText = computed(() => {
  const speed = usage.value?.responseSpeed;
  if (speed == null) return null;
  return `≈ ${speed.toFixed(speed < 10 ? 1 : 0)} tok/s`;
});

async function compactContext(): Promise<void> {
  if (!activeSession.value || isCompacting.value) return;
  isCompacting.value = true;
  try {
    await sessionStore.compactContext();
  } catch (error) {
    handleError(error, {
      id: "context-compaction-manual",
      title: t("errors.contextCompaction.title"),
      description: t("errors.contextCompaction.description"),
    });
  } finally {
    isCompacting.value = false;
  }
}
</script>

<template>
  <Popover v-model:open="isOpen">
    <!-- The ring and the badge share their centers with the button's round
         ends: each is as far from the side as from the top. -->
    <PopoverTrigger as-child>
      <Button
        data-slot="context-usage-trigger"
        type="button"
        variant="ghost"
        size="sm"
        class="has-data-[icon=inline-start]:pl-[5px]"
        :class="usageToneClass"
        :aria-label="triggerLabel"
      >
        <svg
          data-icon="inline-start"
          viewBox="0 0 20 20"
          fill="none"
          :class="usageToneClass"
          aria-hidden="true"
        >
          <circle
            class="stroke-current opacity-25"
            cx="10"
            cy="10"
            :r="RING_RADIUS"
            stroke-width="2"
          />
          <circle
            v-if="usageFraction > 0"
            class="stroke-current transition-[stroke-dashoffset] duration-500"
            cx="10"
            cy="10"
            :r="RING_RADIUS"
            stroke-width="2"
            stroke-linecap="round"
            :stroke-dasharray="RING_CIRCUMFERENCE"
            :stroke-dashoffset="ringDashOffset"
            transform="rotate(-90 10 10)"
          />
        </svg>
        <span data-slot="context-usage-percent" class="tabular-nums">
          {{ usagePercentText }}%
        </span>
        <!-- The divider goes with the cost, so a narrow footer hides both. -->
        <span
          v-if="triggerCostText"
          data-slot="context-usage-cost"
          class="flex items-center gap-1.5"
        >
          <!-- A drawn bar rather than "|", which reaches past the digits. A
               thin, light line reads shorter than the figures' strokes, so it
               is drawn a little taller (0.85em) than their 0.73em to look
               the same height, and about as thick as their 1.6px stems
               (0.11em). -->
          <span
            data-slot="context-usage-divider"
            class="h-[0.85em] w-[0.11em] shrink-0 bg-current opacity-55"
            aria-hidden="true"
          />
          <span class="flex items-center gap-1.5">
            <span data-testid="context-usage-trigger-cost" class="tabular-nums">
              {{ triggerCostText }}
            </span>
            <!-- Centered as a pill; the padding centers its glyphs on the
                 figures, which sit a touch lower. -->
            <Badge
              v-if="isPeakTime"
              data-testid="context-usage-trigger-peak"
              variant="destructive"
              class="-my-1 -mr-[9px] pt-[2.5px]"
            >
              {{ t("project.composer.contextUsage.peak") }}
            </Badge>
          </span>
        </span>
      </Button>
    </PopoverTrigger>

    <!-- Opened by pointer or keyboard, focus stays on the trigger rather than
         ringing the first button, as in the live context popover. -->
    <PopoverContent
      side="top"
      align="start"
      class="w-72 gap-0 p-1.5"
      @open-auto-focus.prevent
    >
      <!-- Laid out like the approval menu: the dividers run edge to edge and
           the guide is a menu-style row at the top, out of the way between
           the button and the controls since the popover opens upwards. The
           sections' own padding makes up the popover's usual 1rem inset.
           The guide opens over the popover's place, so the popover closes. -->
      <template v-if="appearanceStore.helpGuides">
        <HelpGuideButton
          topic="context-window"
          :label="t('help.contextWindowGuide')"
          @open="isOpen = false"
        />
        <Separator :class="DIVIDER_CLASS" />
      </template>
      <Field data-testid="context-section" class="gap-2 p-2.5">
        <div class="flex items-baseline justify-between gap-4">
          <FieldTitle>
            {{ t("project.composer.contextUsage.label") }}
          </FieldTitle>
          <span
            class="text-lg font-semibold tabular-nums"
            :class="usageToneClass"
          >
            {{ precisePercentText }}
          </span>
        </div>
        <Progress :model-value="usageFraction * 100" class="h-1.5" />
        <dl class="flex flex-col gap-1">
          <div class="flex items-baseline justify-between gap-4">
            <dt class="text-muted-foreground">
              {{ t("project.composer.contextUsage.usedTokens") }}
            </dt>
            <dd class="font-medium tabular-nums">
              {{ usedTokensText }}
              <span class="text-muted-foreground font-normal">
                / {{ contextWindowText }}
              </span>
            </dd>
          </div>
          <div
            v-if="usage?.cacheHitRate != null"
            class="flex items-baseline justify-between gap-4"
          >
            <dt class="text-muted-foreground">
              {{ t("project.composer.contextUsage.cacheHitRate") }}
            </dt>
            <dd class="font-medium tabular-nums">{{ cacheHitRateText }}</dd>
          </div>
          <div
            v-if="responseSpeedText"
            data-testid="response-speed"
            class="flex items-baseline justify-between gap-4 whitespace-nowrap"
          >
            <dt class="text-muted-foreground">
              {{ t("project.composer.contextUsage.responseSpeed") }}
            </dt>
            <dd class="font-medium tabular-nums">{{ responseSpeedText }}</dd>
          </div>
        </dl>
        <Button
          data-testid="compact-context-button"
          type="button"
          variant="outline"
          size="sm"
          :disabled="!activeSession || isCompacting"
          @click="compactContext"
        >
          <Spinner v-if="isCompacting" data-icon="inline-start" />
          {{
            isCompacting
              ? t("project.composer.contextUsage.compacting")
              : t("project.composer.contextUsage.compactNow")
          }}
        </Button>
      </Field>

      <Separator :class="DIVIDER_CLASS" />

      <Field data-testid="cost-section" class="gap-2 p-2.5">
        <div class="flex items-baseline justify-between gap-4">
          <FieldTitle class="block min-w-0 truncate">
            {{ t("project.composer.contextUsage.cost") }}
          </FieldTitle>
          <span class="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <span
              class="font-medium tabular-nums"
              :class="limitReached ? 'text-destructive' : ''"
            >
              {{ costText }}
              <span
                v-if="costLimit != null"
                class="text-muted-foreground font-normal"
              >
                / {{ currencyStore.format(costLimit, 2) }}
              </span>
            </span>
            <Badge
              v-if="isPeakTime"
              data-testid="cost-peak"
              variant="destructive"
              class="-my-1 pt-[2.5px]"
            >
              {{ t("project.composer.contextUsage.peak") }}
            </Badge>
          </span>
        </div>
        <Progress
          v-if="costPercent != null"
          :model-value="costPercent"
          :class="[
            'h-1.5',
            limitReached
              ? '[&_[data-slot=progress-indicator]]:bg-destructive'
              : '',
          ]"
        />
        <Field orientation="horizontal">
          <FieldLabel
            for="session-cost-limit-toggle"
            class="text-muted-foreground font-normal"
          >
            {{ t("project.composer.contextUsage.costLimit") }}
          </FieldLabel>
          <Switch
            id="session-cost-limit-toggle"
            data-testid="cost-limit-toggle"
            :model-value="costLimit != null"
            @update:model-value="toggleLimit"
          />
        </Field>
        <!-- Collapses to zero height instead of unmounting so it can ease.
               The negative margin cancels the field's gap while collapsed. -->
        <div
          data-testid="cost-limit-field"
          :inert="costLimit == null"
          :class="[
            'ease-out-expo grid transition-[grid-template-rows,opacity,margin] duration-500 motion-reduce:transition-none',
            costLimit == null
              ? '-mt-2 grid-rows-[0fr] opacity-0'
              : 'mt-0 grid-rows-[1fr] opacity-100',
          ]"
        >
          <!-- The padding keeps the focus ring inside the clipped area. -->
          <div class="-m-1 min-h-0 overflow-hidden p-1">
            <div
              class="border-input focus-within:border-ring focus-within:ring-ring/50 flex h-8 items-center gap-1.5 rounded-lg border px-2.5 focus-within:ring-3"
            >
              <span class="text-muted-foreground text-sm" aria-hidden="true">
                {{ currencyStore.symbol }}
              </span>
              <Input
                v-model="limitDraft"
                data-testid="cost-limit-input"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.5"
                placeholder="0.00"
                :aria-label="t('project.composer.contextUsage.costLimit')"
                class="h-auto min-w-0 flex-1 [appearance:textfield] border-0 bg-transparent p-0 text-sm tabular-nums shadow-none focus-visible:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                @blur="commitLimit"
                @keydown.enter.prevent="commitLimit"
              />
              <span class="text-muted-foreground text-xs">
                {{ currencyStore.currency }}
              </span>
            </div>
          </div>
        </div>
      </Field>

      <template v-if="usesAccount">
        <Separator :class="DIVIDER_CLASS" />

        <Field data-testid="octavo-allowance-section" class="p-2.5">
          <OctavoAllowanceSummary />
        </Field>
      </template>

      <template v-if="usesOctavo">
        <Separator :class="DIVIDER_CLASS" />

        <Field data-testid="octavo-section" class="gap-2 p-2.5">
          <component
            :is="octavoMenu ? OctavoLimitsMenu : 'div'"
            v-bind="
              octavoMenu ?? {
                class: 'flex flex-col gap-2',
              }
            "
          >
            <span class="flex w-full items-center gap-2">
              <span
                class="flex min-w-0 flex-1 items-baseline justify-between gap-4"
              >
                <FieldTitle class="block min-w-0 truncate">
                  {{ t("project.composer.contextUsage.octavo") }}
                </FieldTitle>
                <span
                  v-if="octavoFigures"
                  data-testid="octavo-usage-amount"
                  class="shrink-0 font-medium whitespace-nowrap tabular-nums"
                  :class="
                    octavoFigures.isLimitReached ? 'text-destructive' : ''
                  "
                >
                  {{ currencyStore.format(octavoFigures.spent, 2) }}
                  <span
                    v-if="
                      octavoFigures.limit != null ||
                      !octavoStore.hasOnlyModelBudgets
                    "
                    class="text-muted-foreground font-normal"
                  >
                    /
                    {{
                      octavoFigures.limit == null
                        ? t("preferences.octavo.noLimit")
                        : currencyStore.format(octavoFigures.limit, 2)
                    }}
                  </span>
                </span>
                <Skeleton v-else-if="!octavoStore.problem" class="h-5 w-24" />
              </span>
              <ChevronRightIcon
                v-if="octavoMenu"
                class="-mr-[5px] size-4 shrink-0"
                aria-hidden="true"
              />
            </span>
            <template v-if="octavoFigures">
              <OctavoUsageBar
                v-if="octavoFigures.limit != null"
                :spent="octavoFigures.spent"
                :limit="octavoFigures.limit"
                :reset-period="octavoFigures.resetPeriod"
                :reset-at="octavoFigures.resetAt"
                :whole-key="!octavoShown?.isModel"
                :label="t('project.composer.contextUsage.octavo')"
                class="h-1.5"
              />
              <span
                v-if="octavoFigures.details"
                data-testid="octavo-usage-details"
                class="text-muted-foreground block truncate text-sm"
                :title="formatResetFull(octavoFigures)"
              >
                {{ octavoFigures.details }}
              </span>
            </template>
            <template v-else-if="!octavoStore.problem">
              <Skeleton class="h-1.5 w-full" />
              <Skeleton class="h-5 w-32" />
            </template>
            <span
              v-if="octavoStore.problem"
              data-testid="octavo-usage-problem"
              class="text-muted-foreground block text-sm whitespace-normal"
            >
              {{ t(`preferences.octavo.problem.${octavoStore.problem}`) }}
            </span>
          </component>
        </Field>
      </template>
    </PopoverContent>
  </Popover>
</template>

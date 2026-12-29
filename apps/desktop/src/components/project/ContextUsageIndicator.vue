<script setup lang="ts">
import { TriangleAlertIcon } from "@lucide/vue";
import { useIntervalFn, useNow } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import HelpGuideButton from "@/components/help/HelpGuideButton.vue";
import UsageRing from "@/components/UsageRing.vue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import CometDial from "@/components/vue-bits/CometDial.vue";
import { isDeepSeekModel, isDeepSeekPeakTime } from "@/lib/deepseekPeakHours";
import { scaledPx } from "@/lib/fontScale";
import { formatTokenCount } from "@/lib/format-token-count";
import { LONG_CONTEXT_TOKENS } from "@/shared/longContext";
import type { PineModelSelection } from "@/shared/models";
import { isOctavoProvider, OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { isPineContextCompactionStrategy } from "@/shared/preferences";
import type { PinePromptCache } from "@/shared/sessions";
import { useAppearanceStore } from "@/stores/appearance";
import { useCurrencyStore } from "@/stores/currency";
import { useModelsStore } from "@/stores/models";
import { useSessionStore } from "@/stores/session";

defineProps<{
  /** The Orchestrator's conversations need no compacting. */
  assistant?: boolean;
}>();

const { locale, t } = useI18n();
const sessionStore = useSessionStore();
const {
  activeSession,
  contextUsage: usage,
  isRunning,
} = storeToRefs(sessionStore);
const currencyStore = useCurrencyStore();
const appearanceStore = useAppearanceStore();
const isCompacting = ref(false);

/** A menu separator's look: edge to edge across the popover's padding. */
const DIVIDER_CLASS =
  "bg-border/50 -mx-1.5 my-1.5 data-[orientation=horizontal]:w-auto";
/** Peak prices and a lost cache cost more, but are no errors. */
const WARNING_BADGE_CLASS = "bg-warning/10 text-warning dark:bg-warning/20";
const isOpen = ref(false);
/** The labels are short enough for a narrower popover. */
const isCompactScript = computed(() => /^(zh|ja|ko)/.test(locale.value));

onMounted(() => {
  void currencyStore.load();
});

const modelsStore = useModelsStore();
const now = useNow({
  scheduler: (callback) => useIntervalFn(callback, 15_000),
});
/**
 * The conversation's model costs more at this time of day, except through
 * Octavo, which charges DeepSeek's lower price at every hour.
 */
const isPeakTime = computed(() => {
  const sessionId = activeSession.value?.id;
  const { providerId, modelId } = modelsStore.selectionFor(sessionId) ?? {};
  return (
    providerId !== OCTAVO_ACCOUNT_PROVIDER_ID &&
    isDeepSeekModel(modelId, modelsStore.selectedModelFor(sessionId)?.name) &&
    isDeepSeekPeakTime(now.value)
  );
});

/** Whether the level picked now may lose what the last reply left cached. */
function losesCacheAtLevel(
  cache: PinePromptCache,
  { thinkingLevel }: PineModelSelection,
): boolean {
  const before = cache.thinkingLevel;
  if (!before || before === thinkingLevel) return false;
  const kept = modelsStore.selectedModelFor(
    activeSession.value?.id,
  )?.cacheKeptAcrossLevels;
  return !(
    kept === "all" ||
    (kept === "thinking" && before !== "off" && thinkingLevel !== "off")
  );
}

/**
 * The next message finds no prompt cache: a long conversation has moved to
 * another model than the one that replied last, or to another thinking level
 * without a known way to keep the cache, or Octavo's cache ran out while it
 * was idle. Told from the reply itself, so it also holds for a
 * conversation opened again. A message under way builds the cache anew.
 */
const cacheExpiry = computed<"switched" | "level" | "idle" | undefined>(() => {
  const cache = usage.value?.promptCache;
  const selection = modelsStore.selectionFor(activeSession.value?.id);
  if (!cache || !selection || isRunning.value) return undefined;
  const isSwitched =
    selection.providerId !== cache.providerId ||
    selection.modelId !== cache.modelId;
  const isLong = (usage.value?.tokens ?? 0) >= LONG_CONTEXT_TOKENS;
  if (isSwitched && isLong) return "switched";
  if (!isSwitched && isLong && losesCacheAtLevel(cache, selection))
    return "level";
  return isOctavoProvider(selection.providerId) &&
    cache.expiresAt !== null &&
    now.value.getTime() >= cache.expiresAt
    ? "idle"
    : undefined;
});
const isCacheExpired = computed(() => cacheExpiry.value !== undefined);
/** Why, and what it brings: Octavo's models draw on an allowance. */
const cacheExpiryText = computed(() => {
  if (!cacheExpiry.value) return null;
  if (cacheExpiry.value === "idle")
    return t("project.composer.contextUsage.cacheExpiredIdle");
  const { providerId } =
    modelsStore.selectionFor(activeSession.value?.id) ?? {};
  const cause = cacheExpiry.value === "level" ? "Level" : "Switched";
  const cost =
    providerId && isOctavoProvider(providerId) ? "Allowance" : "Cost";
  return t(`project.composer.contextUsage.cacheExpired${cause}${cost}`);
});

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

const costLimit = computed(() => sessionStore.activeCostLimit);

/** 0–100 share of the cost limit spent; null without a limit. */
const costPercent = computed(() => {
  if (costLimit.value == null || !usage.value) return null;
  return Math.min(100, (usage.value.cost / costLimit.value) * 100);
});

const limitReached = computed(
  () => costPercent.value != null && costPercent.value >= 100,
);

const isUsageHigh = computed(
  () => (usage.value?.percent ?? 0) >= 80 || limitReached.value,
);
const usageToneClass = computed(() =>
  isUsageHigh.value ? "text-destructive" : "text-muted-foreground",
);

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
    isCacheExpired.value
      ? t("project.composer.contextUsage.cacheExpired")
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

const FOLLOW_SETTINGS = "settings";
const isSavingStrategy = ref(false);
async function updateCompactionStrategy(value: unknown): Promise<void> {
  if (isSavingStrategy.value) return;
  isSavingStrategy.value = true;
  try {
    await sessionStore.setActiveCompactionStrategy(
      isPineContextCompactionStrategy(value) ? value : null,
    );
  } catch (error) {
    handleError(error, {
      id: "context-compaction-strategy-save",
      title: t("errors.contextCompactionStrategy.title"),
      description: t("errors.contextCompactionStrategy.description"),
    });
  } finally {
    isSavingStrategy.value = false;
  }
}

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
        <UsageRing
          data-icon="inline-start"
          :percent="usageFraction * 100"
          :class="usageToneClass"
        />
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
              variant="secondary"
              class="-my-1 pt-[2.5px]"
              :class="[WARNING_BADGE_CLASS, isCacheExpired ? '' : '-mr-[9px]']"
            >
              {{ t("project.composer.contextUsage.peak") }}
            </Badge>
          </span>
        </span>
        <!-- Also without a cost. Why is in the popover; a narrow composer
             footer hides it with the cost. Calibrated on rendered pixels
             against the figures: its base lies on their baseline, its tip
             rises 5% of their height above them, as a point looks shorter
             than a flat top, and its line is as heavy as theirs. The margin
             leaves as much room at its end as the ring has at the start. -->
        <TriangleAlertIcon
          v-if="isCacheExpired"
          data-slot="context-usage-cache"
          data-testid="context-usage-trigger-cache"
          class="text-warning -mr-[0.464em] size-[0.893em] -translate-y-[0.045em]"
          :stroke-width="2.7"
        />
      </Button>
    </PopoverTrigger>

    <!-- Opened by pointer or keyboard, focus stays on the trigger rather than
         ringing the first button, as in the live context popover. -->
    <PopoverContent
      side="top"
      align="start"
      class="max-h-(--reka-popover-content-available-height) gap-0 overflow-y-auto p-1.5"
      :class="isCompactScript ? 'w-64' : 'w-70'"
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
        <div class="flex items-center justify-between gap-2">
          <FieldTitle class="block min-w-0 truncate">
            {{ t("project.composer.contextUsage.label") }}
          </FieldTitle>
          <Badge
            v-if="isCacheExpired"
            data-testid="context-cache"
            variant="secondary"
            class="-my-1 pt-[2.5px]"
            :class="WARNING_BADGE_CLASS"
          >
            {{ t("project.composer.contextUsage.cacheExpired") }}
          </Badge>
        </div>
        <FieldDescription
          v-if="cacheExpiryText"
          data-testid="context-cache-description"
          class="text-xs"
        >
          {{ cacheExpiryText }}
        </FieldDescription>
        <CometDial
          :value="usage?.percent ?? null"
          :decimals="1"
          :size="scaledPx(132)"
          :thickness="scaledPx(9)"
          :bounce="0.3"
          :label="t('project.composer.contextUsage.label')"
          :unknown="t('project.composer.contextUsage.unknown')"
          :accent="isUsageHigh ? 'currentColor' : 'var(--primary)'"
          class="-my-1 self-center"
          :class="isUsageHigh ? 'text-destructive' : ''"
        />
        <dl class="flex flex-col gap-1">
          <div class="flex items-baseline justify-between gap-2">
            <dt class="text-muted-foreground">
              {{ t("project.composer.contextUsage.usedTokens") }}
            </dt>
            <dd class="shrink-0 font-medium tabular-nums">
              {{ usedTokensText }}
              <span class="text-muted-foreground font-normal">
                / {{ contextWindowText }}
              </span>
            </dd>
          </div>
          <div
            v-if="usage?.cacheHitRate != null"
            class="flex items-baseline justify-between gap-2"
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
        <!-- When it is compacted by itself, and doing it now. -->
        <div class="flex items-center gap-2">
          <Select
            v-if="!assistant"
            :model-value="
              sessionStore.activeCompactionStrategy ?? FOLLOW_SETTINGS
            "
            :disabled="isSavingStrategy"
            @update:model-value="updateCompactionStrategy"
          >
            <SelectTrigger
              data-testid="compaction-strategy"
              size="sm"
              class="w-auto min-w-0 flex-auto"
              :aria-label="t('project.composer.contextUsage.compaction')"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>
                  {{ t("project.composer.contextUsage.compaction") }}
                </SelectLabel>
                <SelectItem :value="FOLLOW_SETTINGS">
                  {{ t("project.composer.contextUsage.compactionSettings") }}
                </SelectItem>
                <SelectItem value="recommended">
                  {{ t("project.composer.contextUsage.compactionRecommended") }}
                </SelectItem>
                <SelectItem value="passive">
                  {{ t("project.composer.contextUsage.compactionPassive") }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <!-- Its words stay while it works, so the row keeps its widths. -->
          <Button
            data-testid="compact-context-button"
            type="button"
            variant="outline"
            size="sm"
            class="relative flex-auto"
            :disabled="!activeSession || isCompacting"
            :aria-label="
              isCompacting
                ? t('project.composer.contextUsage.compacting')
                : undefined
            "
            @click="compactContext"
          >
            <Spinner v-if="isCompacting" class="absolute" />
            <span :class="isCompacting && 'invisible'">
              {{ t("project.composer.contextUsage.compactShort") }}
            </span>
          </Button>
        </div>
      </Field>

      <Separator :class="DIVIDER_CLASS" />

      <Field data-testid="cost-section" class="gap-2 p-2.5">
        <div class="flex items-baseline justify-between gap-2">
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
              variant="secondary"
              class="-my-1 pt-[2.5px]"
              :class="WARNING_BADGE_CLASS"
            >
              {{ t("project.composer.contextUsage.peak") }}
            </Badge>
          </span>
        </div>
        <FieldDescription
          v-if="isPeakTime"
          data-testid="cost-peak-description"
          class="text-xs"
        >
          {{ t("project.composer.contextUsage.peakDescription") }}
        </FieldDescription>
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
    </PopoverContent>
  </Popover>
</template>

<script setup lang="ts">
import { ChartColumnIcon } from "@lucide/vue";
import { computed, defineAsyncComponent, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useProjectDisplayName } from "@/composables/useProjectDisplayName";
import { focusDialogContainer } from "@/lib/dialogFocus";
import { PHONE_FULLSCREEN_DIALOG } from "@/lib/dialogLayout";
import {
  USAGE_DIMENSIONS,
  USAGE_METRICS,
  USAGE_RANGES,
  USAGE_SERIES,
  assignSeries,
  cachedShare,
  daysBefore,
  groupUsage,
  localDay,
  metricOf,
  octavoEntries,
  rangeStart,
  rowsInRange,
  sumUsage,
  tokensOf,
  usageBars,
  type UsageDimension,
  type UsageEntry,
  type UsageGroup,
  type UsageMetric,
  type UsageRange,
} from "@/lib/usageSummary";
import { formatCurrency } from "@/shared/currency";
import {
  OCTAVO_PROVIDER_NAME,
  RETIRED_OCTAVO_PROVIDER_ID,
} from "@/shared/octavo";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useCurrencyStore } from "@/stores/currency";
import { useModelsStore } from "@/stores/models";
import { useProjectStore } from "@/stores/project";

/**
 * What every model used, over time and by model, purpose and project. Octavo's
 * own records are a view of their own: they cover every computer of the
 * account, and the requests made here are in both.
 */
const UsageChart = defineAsyncComponent(() => import("./UsageChart.vue"));

const SHOWN_GROUPS = 6;
const SOURCES = ["all", "octavo"] as const;
type Source = (typeof SOURCES)[number];
/** Octavo keeps its records this long, and tells of no more at once. */
const OCTAVO_DAYS = 400;

interface Report {
  rows: UsageEntry[] | null;
  hasFailed: boolean;
  isLoading: boolean;
}
const emptyReport = (): Report => ({
  rows: null,
  hasFailed: false,
  isLoading: false,
});

const props = defineProps<{
  /** The range to show as it opens, instead of the one last chosen. */
  initialRange?: UsageRange;
}>();
const open = defineModel<boolean>("open", { required: true });
const { locale, t } = useI18n();
const accountStore = useAldineAccountStore();
const currencyStore = useCurrencyStore();
const modelsStore = useModelsStore();
const projectStore = useProjectStore();
const projectName = useProjectDisplayName();

const reports = shallowRef<Record<Source, Report>>({
  all: emptyReport(),
  octavo: emptyReport(),
});
const chosenSource = ref<Source>("all");
const source = computed(() =>
  accountStore.isSignedIn ? chosenSource.value : "all",
);
const rows = computed(() => reports.value[source.value].rows);
const hasFailed = computed(() => reports.value[source.value].hasFailed);
/** When Octavo's records begin, and what it calls its models. */
const octavoSince = ref<string | null>(null);
const octavoNames = shallowRef<Record<string, string>>({});
/** When the report was read, so that its days end with that one. */
const now = shallowRef(new Date());
const range = ref<UsageRange>("30");
const chosenDimension = ref<UsageDimension>("model");
/** Octavo is not told of projects. */
const dimensions = computed(() =>
  USAGE_DIMENSIONS.filter(
    (option) => source.value === "all" || option !== "project",
  ),
);
const dimension = computed(() =>
  chosen(dimensions.value, chosenDimension.value, "model"),
);
const metric = ref<UsageMetric>("cost");
const isShowingAll = ref(false);
const isChartReady = ref(false);

const update = (of: Source, report: Partial<Report>) => {
  reports.value = {
    ...reports.value,
    [of]: { ...reports.value[of], ...report },
  };
};

async function load(of: Source): Promise<void> {
  if (reports.value[of].isLoading) return;
  update(of, { isLoading: true, hasFailed: false });
  try {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const read = await (of === "all" ? readAll : readOctavo)(timeZone);
    now.value = new Date();
    // The figures read before stay after a failure.
    update(of, read ? { rows: read } : { hasFailed: !reports.value[of].rows });
  } catch (error) {
    update(of, { hasFailed: !reports.value[of].rows });
    handleError(error, { id: "usage.load", title: t("usage.loadFailed") });
  } finally {
    update(of, { isLoading: false });
  }
}

async function readAll(timeZone: string): Promise<UsageEntry[]> {
  return (await window.pine.getUsageReport?.({ timeZone }))?.rows ?? [];
}

/** Undefined when Octavo cannot tell, as before it kept any records. */
async function readOctavo(timeZone: string): Promise<UsageEntry[] | undefined> {
  const today = new Date();
  const result = await window.pine.aldineAccount?.usageHistory({
    from: daysBefore(today, OCTAVO_DAYS - 1),
    to: localDay(today),
    timeZone,
  });
  if (result?.status !== "ready") return undefined;
  octavoSince.value = result.history.since;
  octavoNames.value = result.history.modelNames;
  return octavoEntries(result.history);
}

watch(
  open,
  (isOpen) => {
    // Its content is made anew each time it opens.
    isChartReady.value = false;
    if (!isOpen) return;
    if (props.initialRange) range.value = props.initialRange;
    void load(source.value);
    void currencyStore.load();
    // For the names of the models.
    if (!modelsStore.models.length)
      void modelsStore.load().catch(() => undefined);
  },
  { immediate: true },
);
watch(source, (next) => {
  if (open.value) void load(next);
});
// Another account has other records.
watch(
  () => accountStore.status?.email,
  () => update("octavo", { rows: null, hasFailed: false }),
);

const shownRows = computed(() =>
  rowsInRange(rows.value ?? [], range.value, now.value),
);
const total = computed(() => sumUsage(shownRows.value));
const groups = computed(() =>
  groupUsage(shownRows.value, dimension.value, metric.value),
);
const series = shallowRef<(string | undefined)[]>([]);
watch(
  [groups, metric],
  () => {
    series.value = assignSeries(series.value, groups.value, metric.value);
  },
  { immediate: true, flush: "sync" },
);
watch([source, range, dimension], () => {
  isShowingAll.value = false;
});

const modelNames = computed(
  () =>
    new Map(
      [
        ...modelsStore.models,
        ...modelsStore.imageModels,
        ...modelsStore.videoModels,
      ].map(({ providerId, id, name }) => [
        JSON.stringify([providerId, id]),
        name,
      ]),
    ),
);

function nameOf({ key, sample }: UsageGroup): string {
  if (dimension.value === "kind" || !sample.modelId)
    return source.value === "octavo"
      ? t(`preferences.aldineAccount.usageKind.${sample.kind}`)
      : t(`usage.kinds.${sample.kind}`);
  if (dimension.value === "project")
    return (
      projectName(projectStore.projectById(sample.projectId)) ||
      t("usage.outsideProjects")
    );
  return (
    (source.value === "octavo"
      ? octavoNames.value[sample.modelId]
      : undefined) ??
    modelNames.value.get(key) ??
    sample.modelId
  );
}
function providerOf({ sample }: UsageGroup): string | undefined {
  // Everything of Octavo's is Octavo's.
  if (dimension.value !== "model" || source.value === "octavo")
    return undefined;
  const { providerId } = sample;
  return (
    modelsStore.providers.find(({ id }) => id === providerId)?.name ??
    (providerId === RETIRED_OCTAVO_PROVIDER_ID
      ? OCTAVO_PROVIDER_NAME
      : providerId)
  );
}

const colorAt = (index: number) =>
  index < 0 || index >= USAGE_SERIES
    ? "var(--usage-rest)"
    : `var(--usage-${index + 1})`;
const chart = computed(() => ({
  ...usageBars(
    shownRows.value,
    range.value,
    now.value,
    dimension.value,
    metric.value,
    series.value,
  ),
  series: [
    ...Array.from({ length: USAGE_SERIES }, (_item, index) => {
      const group = groups.value.find(({ key }) => key === series.value[index]);
      return { label: group ? nameOf(group) : "", color: colorAt(index) };
    }),
    { label: t("usage.rest"), color: colorAt(-1) },
  ],
}));

const formatPercent = (share: number) =>
  new Intl.NumberFormat(locale.value, {
    style: "percent",
    maximumFractionDigits: share > 0 && share < 0.1 ? 1 : 0,
  }).format(share);
const formatCount = (value: number) =>
  new Intl.NumberFormat(locale.value).format(value);
const formatTokens = (value: number) =>
  new Intl.NumberFormat(locale.value, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
/** Whole cents, except for less than one unit of the currency. */
const formatCost = (usd: number) =>
  usd === 0 || currencyStore.fromUsd(usd) >= 1
    ? currencyStore.format(usd, 2)
    : currencyStore.format(usd);
/** Tokens without a cost: the model is free, or its price is not known. */
const valueOf = (amounts: UsageGroup) =>
  metric.value === "tokens"
    ? formatTokens(tokensOf(amounts))
    : amounts.cost > 0
      ? formatCost(amounts.cost)
      : "–";
/** Bars are drawn in the shown currency, so its axis has round steps. */
const chartBars = computed(() =>
  metric.value === "cost"
    ? chart.value.bars.map(({ day, values }) => ({
        day,
        values: values.map(currencyStore.fromUsd),
      }))
    : chart.value.bars,
);
const formatChartValue = (value: number) =>
  metric.value === "tokens"
    ? formatTokens(value)
    : formatCost(currencyStore.toUsd(value));
const formatTick = (value: number) =>
  metric.value === "tokens"
    ? formatTokens(value)
    : formatCurrency(value, currencyStore.currency, {
        fractionDigits: Number.isInteger(value) ? 0 : value < 0.1 ? 3 : 2,
      });

const items = computed(() => {
  const whole = metricOf(total.value, metric.value);
  return groups.value.map((group) => {
    const share = whole > 0 ? metricOf(group, metric.value) / whole : 0;
    return {
      key: group.key,
      name: nameOf(group),
      provider: providerOf(group),
      color: colorAt(series.value.indexOf(group.key)),
      value: valueOf(group),
      share,
      percent: share > 0 ? formatPercent(share) : "",
      details: [
        t("usage.requestCount", { count: formatCount(group.calls) }),
        metric.value === "cost"
          ? t("usage.tokenCount", { count: formatTokens(tokensOf(group)) })
          : group.cost > 0
            ? formatCost(group.cost)
            : undefined,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  });
});
const shownItems = computed(() =>
  isShowingAll.value ? items.value : items.value.slice(0, SHOWN_GROUPS),
);
/** Said when the chosen time begins before Octavo's records. */
const sinceNote = computed(() => {
  if (source.value !== "octavo" || !octavoSince.value) return "";
  const since = new Date(octavoSince.value);
  const start = rangeStart(range.value, now.value);
  return start !== undefined && start >= localDay(since)
    ? ""
    : t("usage.octavoSince", {
        date: new Intl.DateTimeFormat(locale.value, {
          dateStyle: "long",
        }).format(since),
      });
});
const tiles = computed(() => {
  const share = cachedShare(total.value);
  return [
    {
      id: "cost",
      label: t("usage.cost"),
      value: formatCost(total.value.cost),
      note: "",
    },
    {
      id: "tokens",
      label: t("usage.tokens"),
      value: formatTokens(tokensOf(total.value)),
      note:
        share === undefined
          ? ""
          : t("usage.cached", { percent: formatPercent(share) }),
    },
    {
      id: "requests",
      label: t("usage.requests"),
      value: formatCount(total.value.calls),
      note: "",
    },
  ];
});
/** Pressing the chosen one again asks for none, and one must stay chosen. */
function chosen<Value extends string>(
  options: readonly Value[],
  value: unknown,
  current: Value,
): Value {
  return options.find((option) => option === value) ?? current;
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      data-testid="usage-dialog"
      :class="[
        'usage-colors flex h-[min(90vh,46rem)] flex-col sm:max-w-3xl',
        PHONE_FULLSCREEN_DIALOG,
      ]"
      @open-auto-focus="focusDialogContainer"
    >
      <DialogHeader>
        <DialogTitle>{{ t("usage.title") }}</DialogTitle>
        <DialogDescription>{{ t("usage.description") }}</DialogDescription>
      </DialogHeader>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup
          type="single"
          orientation="horizontal"
          variant="outline"
          size="sm"
          data-testid="usage-range"
          :model-value="range"
          :aria-label="t('usage.range')"
          @update:model-value="range = chosen(USAGE_RANGES, $event, range)"
        >
          <ToggleGroupItem
            v-for="option in USAGE_RANGES"
            :key="option"
            :value="option"
          >
            {{ t(`usage.ranges.${option}`) }}
          </ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          v-if="accountStore.isSignedIn"
          type="single"
          orientation="horizontal"
          variant="outline"
          size="sm"
          data-testid="usage-source"
          :model-value="source"
          :aria-label="t('usage.source')"
          @update:model-value="
            chosenSource = chosen(SOURCES, $event, chosenSource)
          "
        >
          <ToggleGroupItem
            v-for="option in SOURCES"
            :key="option"
            :value="option"
          >
            {{ t(`usage.sources.${option}`) }}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Empty v-if="hasFailed" class="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyTitle>{{ t("usage.loadFailed") }}</EmptyTitle>
          <EmptyDescription v-if="source === 'octavo'">
            {{ t("usage.octavoUnavailable") }}
          </EmptyDescription>
        </EmptyHeader>
        <Button size="sm" variant="outline" @click="load(source)">
          {{ t("usage.retry") }}
        </Button>
      </Empty>
      <Empty v-else-if="rows && !shownRows.length" class="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon"><ChartColumnIcon /></EmptyMedia>
          <EmptyTitle>{{ t("usage.empty") }}</EmptyTitle>
          <EmptyDescription>
            {{ sinceNote || t("usage.emptyDescription") }}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>

      <DialogScrollArea
        v-else
        class="min-h-0 flex-1"
        viewport-class="scroll-fade-y"
        content-class="flex flex-col gap-5 pb-2"
      >
        <dl class="grid grid-cols-3 gap-2" data-testid="usage-totals">
          <div v-for="tile in tiles" :key="tile.id" class="usage-tile">
            <dt class="text-muted-foreground truncate text-xs">
              {{ tile.label }}
            </dt>
            <dd class="flex flex-col gap-1">
              <Skeleton v-if="!rows" class="h-7 w-20" />
              <span
                v-else
                class="truncate text-base leading-7 font-semibold sm:text-xl"
              >
                {{ tile.value }}
              </span>
              <span class="text-muted-foreground min-h-4 truncate text-xs">
                {{ rows ? tile.note : "" }}
              </span>
            </dd>
          </div>
        </dl>

        <section class="flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <ToggleGroup
              type="single"
              orientation="horizontal"
              variant="outline"
              size="sm"
              data-testid="usage-dimension"
              :model-value="dimension"
              :aria-label="t('usage.groupBy')"
              @update:model-value="
                chosenDimension = chosen(dimensions, $event, dimension)
              "
            >
              <ToggleGroupItem
                v-for="option in dimensions"
                :key="option"
                :value="option"
              >
                {{ t(`usage.dimensions.${option}`) }}
              </ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup
              type="single"
              orientation="horizontal"
              variant="outline"
              size="sm"
              data-testid="usage-metric"
              :model-value="metric"
              :aria-label="t('usage.measure')"
              @update:model-value="
                metric = chosen(USAGE_METRICS, $event, metric)
              "
            >
              <ToggleGroupItem
                v-for="option in USAGE_METRICS"
                :key="option"
                :value="option"
              >
                {{ t(`usage.${option}`) }}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div class="relative h-44">
            <!-- Under the chart, which is loaded when it is first shown. -->
            <Skeleton
              v-if="!rows || !isChartReady"
              class="absolute inset-0"
              data-testid="usage-chart-skeleton"
            />
            <UsageChart
              v-if="rows"
              :bars="chartBars"
              :unit="chart.unit"
              :series="chart.series"
              :format-value="formatChartValue"
              :format-tick="formatTick"
              :label="
                t(
                  chart.unit === 'month'
                    ? 'usage.chartByMonth'
                    : 'usage.chartByDay',
                )
              "
              @vue:mounted="isChartReady = true"
            />
          </div>
        </section>

        <div v-if="!rows" class="flex flex-col gap-1" aria-hidden="true">
          <Skeleton v-for="row in SHOWN_GROUPS" :key="row" class="h-14" />
        </div>
        <div v-else class="flex flex-col gap-1">
          <ul class="flex flex-col gap-1" data-testid="usage-groups">
            <li
              v-for="item in shownItems"
              :key="item.key"
              class="flex h-14 flex-col justify-center gap-1.5"
            >
              <div class="flex items-baseline gap-2 text-sm">
                <span
                  class="size-2 shrink-0 self-center rounded-full"
                  :style="{ backgroundColor: item.color }"
                  aria-hidden="true"
                />
                <span class="min-w-0 truncate font-medium" :title="item.name">
                  {{ item.name }}
                </span>
                <span
                  v-if="item.provider"
                  class="text-muted-foreground min-w-0 flex-1 truncate text-xs"
                >
                  {{ item.provider }}
                </span>
                <span class="ms-auto shrink-0 tabular-nums">
                  {{ item.value }}
                </span>
                <span
                  class="text-muted-foreground w-12 shrink-0 text-end text-xs tabular-nums"
                >
                  {{ item.percent }}
                </span>
              </div>
              <div class="flex items-center gap-3 ps-4">
                <Progress
                  :model-value="item.share * 100"
                  :style="{ '--primary': item.color }"
                  class="h-1 min-w-0 flex-1"
                  aria-hidden="true"
                />
                <span
                  class="text-muted-foreground shrink-0 text-end text-xs tabular-nums sm:w-52"
                >
                  {{ item.details }}
                </span>
              </div>
            </li>
          </ul>
          <Button
            v-if="items.length > SHOWN_GROUPS"
            data-testid="usage-show-all"
            class="self-start"
            size="sm"
            variant="ghost"
            :aria-expanded="isShowingAll"
            @click="isShowingAll = !isShowingAll"
          >
            {{
              isShowingAll
                ? t("usage.showLess")
                : t("usage.showAll", { count: items.length })
            }}
          </Button>
        </div>

        <p class="text-muted-foreground text-xs leading-relaxed">
          {{ t(source === "octavo" ? "usage.octavoNote" : "usage.note") }}
          {{ sinceNote }}
        </p>
      </DialogScrollArea>
    </DialogContent>
  </Dialog>
</template>

<style>
@reference "@/index.css";

.usage-tile {
  @apply bg-muted/50 flex min-w-0 flex-col gap-1 rounded-2xl px-3 py-3 sm:px-3.5;
}

/* Told apart with any colour vision, in this order, on both backgrounds. The
   project colours are steps of one hue, which does not tell models apart. */
.usage-colors {
  --usage-1: #257de0;
  --usage-2: #f47230;
  --usage-3: #00b894;
  --usage-4: #f2a600;
  --usage-5: #ee7fac;
  --usage-rest: color-mix(in oklch, var(--muted-foreground) 45%, transparent);
}

.dark .usage-colors {
  --usage-1: #338ced;
  --usage-2: #e76624;
  --usage-3: #00a888;
  --usage-4: #d28e05;
  --usage-5: #e24d8b;
}
</style>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import ProviderAuthDialog from "@/components/models/ProviderAuthDialog.vue";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { formatOctavoPeriod } from "@/lib/octavoPeriod";
import { OCTAVO_PROVIDER_ID, OCTAVO_PROVIDER_NAME } from "@/shared/octavo";
import { useCurrencyStore } from "@/stores/currency";
import { useModelsStore } from "@/stores/models";
import { octavoUsedPercent, useOctavoStore } from "@/stores/octavo";

const { locale, t } = useI18n();
const modelsStore = useModelsStore();
const octavoStore = useOctavoStore();
const currencyStore = useCurrencyStore();
const isAuthOpen = ref(false);
const isDisconnectOpen = ref(false);
const isDisconnecting = ref(false);

const provider = computed(() => octavoStore.provider);
const usage = computed(() => octavoStore.usage);
const providerName = computed(
  () => provider.value?.name ?? OCTAVO_PROVIDER_NAME,
);
const models = computed(() =>
  modelsStore.models.filter((model) => model.providerId === OCTAVO_PROVIDER_ID),
);

const remainingText = computed(() => {
  const current = usage.value;
  if (!current) return "";
  if (current.limit != null) {
    return currencyStore.format(Math.max(0, current.limit - current.spent), 2);
  }
  return octavoStore.hasOnlyModelBudgets
    ? t("preferences.octavo.noTotalLimit")
    : t("preferences.octavo.noLimit");
});

const resetText = computed(() => {
  const current = usage.value;
  if (!current) return null;
  if (octavoStore.hasOnlyModelBudgets) {
    return t("preferences.octavo.resetsByModel");
  }
  return (
    [formatResetTime(current.resetAt), formatPeriod(current.resetPeriod)]
      .filter(Boolean)
      .join(" · ") || null
  );
});

const modelBudgets = computed(() =>
  (usage.value?.modelBudgets ?? []).map((budget) => {
    const usedPercent = octavoUsedPercent(budget.spent, budget.limit);
    const resetTime = formatResetTime(budget.resetAt);
    return {
      model: budget.model,
      usedPercent,
      isLimitReached: usedPercent >= 100,
      remaining: t("preferences.octavo.remainingAmount", {
        amount: currencyStore.format(budget.remaining, 2),
      }),
      details: [
        `${currencyStore.format(budget.spent, 2)} / ${currencyStore.format(budget.limit, 2)}`,
        formatPeriod(budget.resetPeriod),
        resetTime
          ? t("preferences.octavo.resetsOn", { date: resetTime })
          : undefined,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  }),
);

function formatResetTime(resetAt: string | undefined): string | undefined {
  return resetAt
    ? new Intl.DateTimeFormat(locale.value, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(resetAt))
    : undefined;
}

function formatPeriod(resetPeriod: string | undefined): string | undefined {
  const period = resetPeriod
    ? formatOctavoPeriod(resetPeriod, locale.value)
    : undefined;
  return period ? t("preferences.octavo.every", { period }) : undefined;
}

const rateLimitText = computed(() => {
  const format = new Intl.NumberFormat(locale.value);
  const { requestsPerMinute, tokensPerMinute } = usage.value ?? {};
  return [
    requestsPerMinute === undefined
      ? undefined
      : t("preferences.octavo.requestsPerMinute", {
          count: format.format(requestsPerMinute),
        }),
    tokensPerMinute === undefined
      ? undefined
      : t("preferences.octavo.tokensPerMinute", {
          count: format.format(tokensPerMinute),
        }),
  ]
    .filter(Boolean)
    .join(" · ");
});

const updatedText = computed(() =>
  octavoStore.updatedAt == null
    ? ""
    : t("preferences.octavo.updatedAt", {
        time: new Intl.DateTimeFormat(locale.value, {
          timeStyle: "short",
        }).format(octavoStore.updatedAt),
      }),
);

onMounted(() => {
  void currencyStore.load();
  void octavoStore.load({ force: true });
});

function handleConnected(): void {
  isAuthOpen.value = false;
  octavoStore.reset();
  void octavoStore.load({ force: true });
}

async function disconnect(): Promise<void> {
  if (isDisconnecting.value) return;
  isDisconnecting.value = true;
  try {
    await modelsStore.logout(OCTAVO_PROVIDER_ID);
    octavoStore.reset();
    isDisconnectOpen.value = false;
  } catch (error) {
    handleError(error, {
      id: `provider.disconnect.${OCTAVO_PROVIDER_ID}`,
      title: t("errors.providerDisconnect.title"),
      description: t("errors.providerDisconnect.description"),
    });
  } finally {
    isDisconnecting.value = false;
  }
}
</script>

<template>
  <FieldGroup data-testid="octavo-settings">
    <FieldSet>
      <FieldLegend variant="label" class="text-xs text-muted-foreground">
        {{ t("preferences.octavo.keyGroup") }}
      </FieldLegend>
      <Field orientation="responsive">
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <FieldTitle>
            {{ usage?.keyName ?? t("preferences.octavo.keyUnnamed") }}
          </FieldTitle>
          <FieldDescription>
            {{
              provider?.configured
                ? t("preferences.octavo.connected")
                : t("preferences.octavo.description")
            }}
          </FieldDescription>
        </div>
        <Skeleton v-if="!provider" class="h-8 w-24 shrink-0" />
        <!-- A key written in models.json is changed where it was set up. -->
        <div
          v-else-if="!provider.isCustom"
          class="flex shrink-0 flex-wrap items-center gap-2"
        >
          <Button
            v-if="provider.configured"
            data-testid="octavo-disconnect"
            variant="ghost"
            size="sm"
            @click="isDisconnectOpen = true"
          >
            <!-- The page is Octavo's own, so the short name leaves room. -->
            {{ t("providers.disconnect", { provider: "Octavo" }) }}
          </Button>
          <Button
            data-testid="octavo-connect"
            :variant="provider.configured ? 'outline' : 'default'"
            size="sm"
            @click="isAuthOpen = true"
          >
            {{
              provider.configured
                ? t("preferences.octavo.replaceKey")
                : t("preferences.octavo.connect")
            }}
          </Button>
        </div>
      </Field>
    </FieldSet>

    <template v-if="provider?.configured">
      <FieldSeparator />

      <FieldSet data-testid="octavo-usage">
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.octavo.usageGroup") }}
        </FieldLegend>
        <FieldGroup class="gap-4">
          <template v-if="usage">
            <div class="flex flex-col gap-2">
              <div class="flex items-baseline justify-between gap-4">
                <FieldTitle>{{ t("preferences.octavo.used") }}</FieldTitle>
                <span
                  data-testid="octavo-used"
                  class="text-lg font-semibold tabular-nums"
                  :class="octavoStore.isLimitReached ? 'text-destructive' : ''"
                >
                  {{ currencyStore.format(usage.spent, 2) }}
                  <span
                    v-if="usage.limit != null"
                    class="text-sm font-normal text-muted-foreground"
                  >
                    / {{ currencyStore.format(usage.limit, 2) }}
                  </span>
                </span>
              </div>
              <Progress
                v-if="octavoStore.usedPercent != null"
                :model-value="octavoStore.usedPercent"
                :class="
                  octavoStore.isLimitReached
                    ? '[&_[data-slot=progress-indicator]]:bg-destructive'
                    : ''
                "
              />
            </div>
            <dl class="flex flex-col gap-2 text-sm">
              <div class="flex items-baseline justify-between gap-4">
                <dt class="text-muted-foreground">
                  {{ t("preferences.octavo.remaining") }}
                </dt>
                <dd
                  data-testid="octavo-remaining"
                  class="text-right tabular-nums"
                >
                  {{ remainingText }}
                </dd>
              </div>
              <div
                v-if="resetText"
                class="flex items-baseline justify-between gap-4"
              >
                <dt class="text-muted-foreground">
                  {{ t("preferences.octavo.reset") }}
                </dt>
                <dd data-testid="octavo-reset" class="text-right">
                  {{ resetText }}
                </dd>
              </div>
              <div
                v-if="rateLimitText"
                class="flex items-baseline justify-between gap-4"
              >
                <dt class="text-muted-foreground">
                  {{ t("preferences.octavo.rateLimits") }}
                </dt>
                <dd class="text-right">{{ rateLimitText }}</dd>
              </div>
            </dl>
            <FieldDescription v-if="octavoStore.isLimitReached">
              {{ t("preferences.octavo.limitReached") }}
            </FieldDescription>
            <div
              v-if="modelBudgets.length > 0"
              data-testid="octavo-model-budgets"
              class="flex flex-col gap-3"
            >
              <FieldTitle>{{ t("preferences.octavo.modelLimits") }}</FieldTitle>
              <ul class="flex flex-col gap-4">
                <li
                  v-for="budget in modelBudgets"
                  :key="budget.model"
                  class="flex flex-col gap-1.5 text-sm"
                >
                  <div class="flex items-baseline justify-between gap-4">
                    <span class="min-w-0 break-words">{{ budget.model }}</span>
                    <span
                      class="shrink-0 tabular-nums"
                      :class="budget.isLimitReached ? 'text-destructive' : ''"
                    >
                      {{ budget.remaining }}
                    </span>
                  </div>
                  <Progress
                    :model-value="budget.usedPercent"
                    :aria-label="budget.model"
                    class="h-1.5"
                    :class="
                      budget.isLimitReached
                        ? '[&_[data-slot=progress-indicator]]:bg-destructive'
                        : ''
                    "
                  />
                  <FieldDescription class="tabular-nums">
                    {{ budget.details }}
                  </FieldDescription>
                </li>
              </ul>
            </div>
          </template>
          <template v-else-if="!octavoStore.problem">
            <div class="flex flex-col gap-2">
              <Skeleton class="h-7 w-full" />
              <Skeleton class="h-2 w-full" />
            </div>
            <div class="flex flex-col gap-2">
              <Skeleton class="h-5 w-full" />
              <Skeleton class="h-5 w-full" />
            </div>
          </template>
          <p
            v-if="octavoStore.problem"
            data-testid="octavo-problem"
            class="text-sm text-muted-foreground"
          >
            {{ t(`preferences.octavo.problem.${octavoStore.problem}`) }}
          </p>
          <div class="flex items-center justify-between gap-4">
            <FieldDescription>{{ updatedText }}</FieldDescription>
            <Button
              data-testid="octavo-refresh"
              variant="outline"
              size="sm"
              :disabled="octavoStore.isLoading"
              @click="octavoStore.load({ force: true })"
            >
              <Spinner v-if="octavoStore.isLoading" data-icon="inline-start" />
              {{ t("preferences.octavo.refresh") }}
            </Button>
          </div>
        </FieldGroup>
      </FieldSet>

      <FieldSeparator />

      <FieldSet>
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.octavo.modelsGroup") }}
        </FieldLegend>
        <div
          v-if="models.length > 0"
          data-testid="octavo-models"
          class="flex flex-wrap gap-2"
        >
          <Badge v-for="model in models" :key="model.id" variant="secondary">
            {{ model.name }}
          </Badge>
        </div>
        <FieldDescription v-else>
          {{ t("preferences.octavo.noModels") }}
        </FieldDescription>
      </FieldSet>
    </template>
  </FieldGroup>

  <ProviderAuthDialog
    v-model:open="isAuthOpen"
    :provider="provider ?? null"
    @connected="handleConnected"
  />

  <AlertDialog v-model:open="isDisconnectOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("providers.disconnectTitle", { provider: providerName }) }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("providers.disconnectDescription", { provider: providerName }) }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="isDisconnecting">
          {{ t("common.cancel") }}
        </AlertDialogCancel>
        <AlertDialogAction
          data-testid="octavo-confirm-disconnect"
          variant="destructive"
          :disabled="isDisconnecting"
          @click.prevent="disconnect"
        >
          <Spinner v-if="isDisconnecting" data-icon="inline-start" />
          {{ t("providers.disconnectConfirm") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

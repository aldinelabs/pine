<script setup lang="ts">
import { RotateCwIcon } from "@lucide/vue";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import OctavoPrice from "@/components/octavo/OctavoPrice.vue";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { isDesktopClient } from "@/lib/clientRuntime";
import { formatOctavoLowerPrice, formatOctavoPrice } from "@/lib/octavoCharge";
import type {
  AldineAccountProblem,
  OctavoCreditPack,
} from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useCurrencyStore } from "@/stores/currency";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/**
 * Usage Credits: how many are left, and the packs on sale. Paddle's terms rule
 * out saying what a credit is worth, so only a whole pack has a price.
 */
const { locale, t } = useI18n();
const store = useAldineAccountStore();
const currencyStore = useCurrencyStore();
const { content } = useOctavoContent();
/** Paying happens in the browser of Pine's own computer. */
const isDesktop = isDesktopClient();
const packs = ref<OctavoCreditPack[] | null>(null);
const problem = ref<AldineAccountProblem | null>(null);
/** The pack whose payment page is being opened. */
const pending = ref<number | null>(null);

const formatCount = (count: number) =>
  new Intl.NumberFormat(locale.value).format(count);

/** Each purchase lasts a year of its own, so only the nearest end is told. */
const expiring = computed(() => {
  const first = store.usage?.creditsExpiring;
  return (
    first &&
    t("preferences.aldineAccount.creditsExpiring", {
      count: formatCount(first.credits),
      date: new Intl.DateTimeFormat(locale.value, { dateStyle: "long" }).format(
        new Date(first.at),
      ),
    })
  );
});

function priceOf({ prices, discount }: OctavoCreditPack) {
  if (!prices) return undefined;
  const { wanted } = currencyStore;
  const full = formatOctavoPrice(prices, wanted, locale.value);
  const lower = formatOctavoLowerPrice(
    prices,
    discount?.prices,
    wanted,
    locale.value,
  );
  return lower ? { price: lower, full } : { price: full };
}
const listed = computed(() =>
  packs.value?.map((pack) => ({ ...pack, price: priceOf(pack) })),
);

async function loadPacks(): Promise<void> {
  try {
    const result = await store.creditPacks();
    if (result.ok) packs.value = result.packs;
    else problem.value ??= result.problem;
  } catch (error) {
    problem.value ??= "failed";
    console.error("[Pine] octavo-credits", error);
  }
}

async function buy(credits: number): Promise<void> {
  problem.value = null;
  pending.value = credits;
  try {
    problem.value = (await store.buyCredits(credits)) ?? null;
  } catch (error) {
    problem.value = "failed";
    console.error("[Pine] octavo-credits", error);
  }
  pending.value = null;
  // The pack may no longer be on sale.
  if (problem.value === "failed") await loadPacks();
}

/** What a hint pointed to: brought into view once whole, and set apart. */
const offer = useOctavoOfferStore();
const isHighlighted = computed(() => offer.shown === "credits");
const section = useTemplateRef<{ $el: HTMLElement }>("section");
watch(
  () => isHighlighted.value && (packs.value !== null || !isDesktop),
  async (isShown) => {
    if (!isShown) return;
    await nextTick();
    section.value?.$el.scrollIntoView({ block: "center" });
  },
  { immediate: true },
);

function retry(): void {
  problem.value = null;
  void loadPacks();
}

if (isDesktop) void loadPacks();
// Tells the system's region, which the currency follows by default.
void currencyStore.load();
</script>

<template>
  <FieldSet ref="section" data-testid="octavo-credits">
    <FieldLegend variant="label" class="text-xs text-muted-foreground">
      {{ t("preferences.aldineAccount.credits") }}
    </FieldLegend>
    <div class="flex flex-col gap-1">
      <div class="flex items-baseline justify-between gap-4 text-sm">
        <span>{{ t("preferences.aldineAccount.creditsLeft") }}</span>
        <Skeleton v-if="store.usage?.credits === undefined" class="h-5 w-12" />
        <span
          v-else
          data-testid="octavo-credits-left"
          class="font-medium tabular-nums"
        >
          {{ formatCount(store.usage.credits) }}
        </span>
      </div>
      <FieldDescription v-if="expiring" data-testid="octavo-credits-expiring">
        {{ expiring }}
      </FieldDescription>
    </div>

    <template v-if="isDesktop">
      <ItemGroup
        v-if="listed"
        class="grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-2 data-highlighted:rounded-2xl data-highlighted:outline-2 data-highlighted:outline-offset-6 data-highlighted:outline-primary"
        :data-highlighted="isHighlighted || undefined"
      >
        <Item
          v-for="pack in listed"
          :key="pack.credits"
          variant="outline"
          size="sm"
          role="listitem"
          :data-testid="`octavo-credits-${pack.credits}`"
        >
          <ItemContent>
            <ItemTitle class="tabular-nums">
              {{
                t("preferences.aldineAccount.creditPack", {
                  count: formatCount(pack.credits),
                })
              }}
              <span
                v-if="pack.multiplier"
                class="text-xs text-emerald-600 dark:text-emerald-400"
              >
                {{ formatCount(pack.multiplier) }}×
              </span>
            </ItemTitle>
          </ItemContent>
          <ItemActions>
            <span
              v-if="pack.price"
              class="flex flex-col items-end text-sm leading-tight text-muted-foreground tabular-nums"
              data-testid="octavo-credits-price"
            >
              <OctavoPrice v-bind="pack.price" />
            </span>
            <Button
              size="sm"
              :disabled="pending !== null"
              :aria-label="
                t('preferences.aldineAccount.buyPack', {
                  count: formatCount(pack.credits),
                })
              "
              @click="buy(pack.credits)"
            >
              <Spinner
                v-if="pending === pack.credits"
                data-icon="inline-start"
              />
              {{ t("preferences.aldineAccount.buy") }}
            </Button>
          </ItemActions>
        </Item>
      </ItemGroup>
      <div
        v-else-if="!problem"
        class="grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-2"
      >
        <Skeleton v-for="index in 4" :key="index" class="h-14 rounded-2xl" />
      </div>

      <div v-if="problem" class="flex items-center justify-between gap-4">
        <p
          data-testid="octavo-credits-problem"
          role="alert"
          class="text-sm text-destructive"
        >
          {{ t(`preferences.aldineAccount.problem.${problem}`) }}
        </p>
        <Button
          v-if="!packs"
          data-testid="octavo-credits-retry"
          variant="outline"
          size="sm"
          class="shrink-0"
          @click="retry"
        >
          <RotateCwIcon data-icon="inline-start" />
          {{ t("project.transcript.retry") }}
        </Button>
      </div>
    </template>
    <FieldDescription
      v-if="content.notes.credits"
      data-testid="octavo-credits-note"
    >
      {{ content.notes.credits }}
    </FieldDescription>
  </FieldSet>
</template>

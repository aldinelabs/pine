<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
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
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { isDesktopClient } from "@/lib/clientRuntime";
import {
  formatOctavoCharge,
  formatOctavoPrice,
  octavoPriceIn,
} from "@/lib/octavoCharge";
import type {
  AldineAccountProblem,
  OctavoCharge,
  OctavoPaidPlan,
  OctavoPrices,
} from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useCurrencyStore } from "@/stores/currency";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/**
 * The Octavo plan of the signed-in account, and buying or changing it. The slot
 * holds what is used of it, below its name.
 */
type PlanAction = "choose" | "upgrade" | "switchTo" | "stayOn" | "resume";
interface PlanChange {
  plan: OctavoPaidPlan;
  action: Exclude<PlanAction, "choose">;
  charge: OctavoCharge | null;
  /** When a cancelled subscription, which this resumes, renews again. */
  resumesOn?: string;
}

/** The usage of each plan as a multiple of Free's. */
const PLANS = [
  { id: "free", times: 1 },
  { id: "plus", times: 8 },
  { id: "pro", times: 20 },
] as const;

const { locale, t } = useI18n();
const store = useAldineAccountStore();
const currencyStore = useCurrencyStore();
/** Paying happens in the browser of Pine's own computer. */
const isDesktop = isDesktopClient();
const problem = ref<AldineAccountProblem | null>(null);
const pending = ref<OctavoPaidPlan | "subscription" | "confirm" | null>(null);
const change = ref<PlanChange | null>(null);
const isConfirmOpen = ref(false);
/** Null until Octavo has answered. */
const prices = ref<Partial<Record<OctavoPaidPlan, OctavoPrices | null>> | null>(
  null,
);

const usage = computed(() => store.usage);
const subscription = computed(() => usage.value?.subscription ?? null);
const planName = (plan: "free" | OctavoPaidPlan) =>
  t(`preferences.aldineAccount.${plan}`);
const currentName = computed(() => {
  const plan = usage.value?.plan;
  return plan && plan !== "other" ? planName(plan) : "";
});
const formatDate = (time: string, dateStyle: "long" | "medium" = "long") =>
  new Intl.DateTimeFormat(locale.value, { dateStyle }).format(new Date(time));

const description = computed(() => {
  if (store.isPlanUpdating) return t("preferences.aldineAccount.updating");
  if (store.isPlanClosed)
    return t("preferences.aldineAccount.problem.plan-closed");
  const current = subscription.value;
  if (!current) return undefined;
  if (current.status === "paused") return t("preferences.aldineAccount.paused");
  // After a refund, for example: there is a subscription, but no paid plan.
  if (usage.value?.plan === "free")
    return t("preferences.aldineAccount.restorePaid");
  if (current.status === "past_due")
    return t("preferences.aldineAccount.pastDue");
  if (current.endsAt)
    return t("preferences.aldineAccount.endsOn", {
      date: formatDate(current.endsAt),
    });
  if (!current.renewsAt) return undefined;
  const date = formatDate(current.renewsAt);
  return current.nextPlan
    ? t("preferences.aldineAccount.changesOn", {
        date,
        plan: planName(current.nextPlan),
      })
    : t("preferences.aldineAccount.renewsOn", { date });
});

const canBuy = computed(
  () => isDesktop && usage.value?.plan === "free" && !subscription.value,
);
/** Otherwise only the subscription's own page helps, or nothing does. */
const canChange = computed(
  () =>
    isDesktop &&
    (usage.value?.plan === "plus" || usage.value?.plan === "pro") &&
    subscription.value?.status === "active",
);

function actionFor(plan: "free" | OctavoPaidPlan): PlanAction | undefined {
  if (plan === "free") return undefined;
  if (canBuy.value) return "choose";
  if (!canChange.value) return undefined;
  // Cancelled, but not over: it can go on as it is or, better, as Pro.
  if (subscription.value?.endsAt)
    return plan === usage.value?.plan
      ? "resume"
      : plan === "pro"
        ? "upgrade"
        : undefined;
  const next = subscription.value?.nextPlan;
  if (plan === usage.value?.plan) return next ? "stayOn" : undefined;
  if (plan === next) return undefined;
  return plan === "pro" ? "upgrade" : "switchTo";
}

/** What a plan costs; Free is zero in the currency the others show. */
function monthlyPrice(plan: "free" | OctavoPaidPlan): string | undefined {
  const { plus, pro } = prices.value ?? {};
  const known = plan === "free" ? (plus ?? pro) : prices.value?.[plan];
  if (!known) return undefined;
  const currency = octavoPriceIn(known, currencyStore.wanted).currency;
  return t("preferences.aldineAccount.perMonth", {
    price: formatOctavoPrice(
      plan === "free" ? { USD: "0", [currency]: "0" } : known,
      currency,
      locale.value,
    ),
  });
}

/** A price that cannot be read is left out: the checkout shows it anyway. */
async function loadPrices(): Promise<void> {
  try {
    const result = await store.plans();
    prices.value = result.ok
      ? Object.fromEntries(
          result.plans.map((entry) => [entry.plan, entry.prices]),
        )
      : {};
  } catch (error) {
    prices.value = {};
    console.error("[Pine] octavo-plan", error);
  }
}
void loadPrices();
// Tells the system's region, which the currency follows by default.
void currencyStore.load();

const plans = computed(() =>
  PLANS.filter(({ id }) => id !== "free" || !store.isPlanClosed).map(
    ({ id, times }) => ({
      id,
      action: actionFor(id),
      isCurrent: id === usage.value?.plan,
      name: planName(id),
      price: monthlyPrice(id),
      startsOn:
        id === subscription.value?.nextPlan && subscription.value.renewsAt
          ? formatDate(subscription.value.renewsAt, "medium")
          : undefined,
      usage:
        times === 1
          ? t("preferences.aldineAccount.basicUsage")
          : t("preferences.aldineAccount.timesFree", { count: times }),
    }),
  ),
);

/** The plan a link or hint pointed to: brought into view, and set apart. */
const offer = useOctavoOfferStore();
const planList = useTemplateRef<{ $el: HTMLElement }>("planList");
watch(
  () =>
    offer.shown !== null && offer.shown !== "credits" && usage.value !== null,
  async (isShown) => {
    if (!isShown) return;
    await nextTick();
    planList.value?.$el
      .querySelector("[data-highlighted]")
      ?.scrollIntoView({ block: "center" });
  },
  { immediate: true },
);

const actionLabel = (action: PlanAction, plan: OctavoPaidPlan) =>
  t(`preferences.aldineAccount.${action}`, { plan: planName(plan) });
const confirmLabel = computed(() => {
  if (!change.value) return "";
  const { plan, action, charge } = change.value;
  return charge
    ? t("preferences.aldineAccount.pay", {
        amount: formatOctavoCharge(charge, locale.value),
      })
    : actionLabel(action, plan);
});

/** Runs one action, showing what went wrong below the plans. */
async function run(
  name: NonNullable<typeof pending.value>,
  action: () => Promise<AldineAccountProblem | undefined>,
): Promise<void> {
  if (pending.value) return;
  problem.value = null;
  pending.value = name;
  try {
    problem.value = (await action()) ?? null;
  } catch (error) {
    problem.value = "failed";
    console.error("[Pine] octavo-plan", error);
  }
  pending.value = null;
  // There is a subscription the figures here do not show yet, or one that was
  // resumed before the payment for its upgrade failed.
  if (
    problem.value === "already-subscribed" ||
    problem.value === "payment-failed"
  )
    void store.loadUsage({ force: true });
}

function start(action: PlanAction, plan: OctavoPaidPlan): Promise<void> {
  return run(plan, async () => {
    if (action === "choose") return store.checkout(plan);
    const preview = await store.previewPlan(plan);
    if (!preview.ok) return preview.problem;
    const endsAt = subscription.value?.endsAt;
    change.value = {
      action,
      plan,
      charge: preview.charge,
      ...(endsAt ? { resumesOn: formatDate(endsAt) } : {}),
    };
    isConfirmOpen.value = true;
    return undefined;
  });
}

async function confirm(): Promise<void> {
  const plan = change.value?.plan;
  if (!plan) return;
  await run("confirm", () => store.changePlan(plan));
  isConfirmOpen.value = false;
}

/** A payment under way cannot be called back by closing the dialog. */
function setConfirmOpen(open: boolean): void {
  if (pending.value !== "confirm") isConfirmOpen.value = open;
}

const planNote = computed(() => {
  const value = t("preferences.aldineAccount.valueNote");
  // A full-width stop brings its own space.
  const gap = value.endsWith("。") ? "" : " ";
  return value + gap + t("preferences.aldineAccount.priceNote");
});
</script>

<template>
  <FieldSet>
    <FieldLegend variant="label" class="text-xs text-muted-foreground">
      {{ t("preferences.aldineAccount.plan") }}
    </FieldLegend>
    <Field orientation="responsive">
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <FieldTitle v-if="usage" data-testid="aldine-account-plan">
          Octavo {{ currentName }}
        </FieldTitle>
        <template v-else-if="!store.usageProblem">
          <Skeleton class="h-5 w-24" />
          <Skeleton class="h-5 w-44" />
        </template>
        <FieldDescription
          v-if="description"
          data-testid="aldine-account-renewal"
          role="status"
        >
          {{ description }}
        </FieldDescription>
      </div>
      <Button
        v-if="isDesktop && subscription"
        data-testid="aldine-account-subscription"
        variant="outline"
        size="sm"
        class="shrink-0"
        :disabled="pending !== null"
        @click="run('subscription', () => store.openPage('subscription'))"
      >
        <Spinner v-if="pending === 'subscription'" data-icon="inline-start" />
        {{ t("preferences.aldineAccount.manageSubscription") }}
      </Button>
    </Field>

    <slot />

    <ItemGroup
      v-if="usage"
      ref="planList"
      class="gap-2"
      data-testid="octavo-plans"
    >
      <Item
        v-for="plan in plans"
        :key="plan.id"
        variant="outline"
        size="sm"
        role="listitem"
        :data-testid="`octavo-plan-${plan.id}`"
        :data-highlighted="plan.id === offer.shown || undefined"
        class="data-highlighted:border-primary data-highlighted:ring-3 data-highlighted:ring-primary/20"
      >
        <ItemContent>
          <ItemTitle>
            {{ plan.name }}
            <Skeleton v-if="prices === null" class="h-4 w-20" />
            <span
              v-else-if="plan.price"
              class="font-normal text-muted-foreground tabular-nums"
            >
              {{ plan.price }}
            </span>
          </ItemTitle>
          <ItemDescription>{{ plan.usage }}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Badge v-if="plan.isCurrent" variant="secondary">
            {{ t("preferences.aldineAccount.currentPlan") }}
          </Badge>
          <Badge v-else-if="plan.startsOn" variant="outline">
            {{
              t("preferences.aldineAccount.startsOn", { date: plan.startsOn })
            }}
          </Badge>
          <Button
            v-if="plan.action && plan.id !== 'free'"
            :data-testid="`octavo-plan-${plan.id}-action`"
            size="sm"
            :variant="plan.id === 'pro' ? 'default' : 'outline'"
            :disabled="pending !== null || store.isPlanUpdating"
            @click="start(plan.action, plan.id)"
          >
            <Spinner v-if="pending === plan.id" data-icon="inline-start" />
            {{ actionLabel(plan.action, plan.id) }}
          </Button>
        </ItemActions>
      </Item>
    </ItemGroup>
    <div v-else-if="!store.usageProblem" class="flex flex-col gap-2">
      <Skeleton v-for="plan in PLANS" :key="plan.id" class="h-17 rounded-2xl" />
    </div>

    <p
      v-if="problem"
      data-testid="octavo-plan-problem"
      role="alert"
      class="text-sm text-destructive"
    >
      {{ t(`preferences.aldineAccount.problem.${problem}`) }}
    </p>
    <FieldDescription v-if="usage" data-testid="octavo-plan-note">
      {{ planNote }}
    </FieldDescription>
  </FieldSet>

  <AlertDialog :open="isConfirmOpen" @update:open="setConfirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ change ? actionLabel(change.action, change.plan) : "" }}
        </AlertDialogTitle>
        <AlertDialogDescription v-if="change" data-testid="octavo-plan-change">
          {{
            change.charge
              ? t("preferences.aldineAccount.chargedNow", {
                  amount: formatOctavoCharge(change.charge, locale),
                })
              : t("preferences.aldineAccount.notCharged")
          }}
          <span v-if="change.action !== 'resume'" class="block">
            {{ t(`preferences.aldineAccount.effect.${change.action}`) }}
          </span>
          <span v-if="change.resumesOn" class="block">
            {{
              t("preferences.aldineAccount.effect.resume", {
                date: change.resumesOn,
                plan: planName(change.plan),
              })
            }}
          </span>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="pending === 'confirm'">
          {{ t("common.cancel") }}
        </AlertDialogCancel>
        <AlertDialogAction
          data-testid="octavo-plan-confirm"
          :disabled="pending === 'confirm'"
          @click.prevent="confirm"
        >
          <Spinner v-if="pending === 'confirm'" data-icon="inline-start" />
          {{ confirmLabel }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { ExternalLinkIcon } from "@lucide/vue";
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
import OctavoPrice from "@/components/octavo/OctavoPrice.vue";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { isDesktopClient } from "@/lib/clientRuntime";
import {
  formatOctavoCharge,
  formatOctavoLowerPrice,
  formatOctavoPrice,
  octavoPriceIn,
} from "@/lib/octavoCharge";
import type {
  AldineAccountProblem,
  OctavoCharge,
  OctavoPlanDiscount,
} from "@/shared/aldineAccount";
import {
  isFreeOctavoPlan,
  largerOctavoPlans,
  type OctavoContentPlan,
} from "@/shared/octavoContent";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useCurrencyStore } from "@/stores/currency";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/**
 * The Octavo plan of the signed-in account, and buying or changing it. The slot
 * holds what is used of it, below its name.
 */
type PlanAction = "choose" | "upgrade" | "switchTo" | "stayOn" | "resume";
interface PlanChange {
  plan: string;
  action: Exclude<PlanAction, "choose">;
  /** The names of the plans before the change, which it may take back. */
  current: string;
  next: string;
  charge: OctavoCharge | null;
  /** When a cancelled subscription, which this resumes, renews again. */
  resumesOn?: string;
}

const { locale, t } = useI18n();
const store = useAldineAccountStore();
const currencyStore = useCurrencyStore();
/** Paying happens in the browser of Pine's own computer. */
const isDesktop = isDesktopClient();
const problem = ref<AldineAccountProblem | null>(null);
/** What is under way, a plan by its `id`. */
const pending = ref<{ plan: string } | "subscription" | "confirm" | null>(null);
const change = ref<PlanChange | null>(null);
const isConfirmOpen = ref(false);
/** What subscribing does to the trial, said before the payment page opens. */
const trialNotice = ref<{ plan: string; text: string } | null>(null);
const isTrialNoticeOpen = ref(false);
const { content, isPending, planName } = useOctavoContent();

const usage = computed(() => store.usage);
const subscription = computed(() => usage.value?.subscription ?? null);
const current = computed(() => usage.value?.plan ?? "");
/** Empty for a plan that Octavo does not list. */
const nameOf = (plan: string) => planName(plan) ?? "";
const isFree = computed(() => isFreeOctavoPlan(content.value, current.value));
const formatDate = (time: string, dateStyle: "long" | "medium" = "long") =>
  new Intl.DateTimeFormat(locale.value, { dateStyle }).format(new Date(time));

/** The trial of somebody who was invited, while it can begin or runs. */
const trial = computed(() => {
  const held = usage.value?.trial;
  return subscription.value || held?.state === "ended" ? undefined : held;
});
const isTrying = computed(() => trial.value?.state === "active");

const formatTime = (time: string) =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(time));

const description = computed(() => {
  if (store.isPlanUpdating) return t("preferences.aldineAccount.updating");
  if (trial.value?.state === "active")
    return t("preferences.aldineAccount.trial.active", {
      date: formatTime(trial.value.endsAt),
    });
  if (trial.value?.state === "available")
    return t("preferences.aldineAccount.trial.available", {
      plan: planName(trial.value.plan) ?? "Octavo",
      days: trial.value.days,
      date: formatDate(trial.value.startBy),
    });
  if (trial.value) return t("preferences.aldineAccount.trial.review");
  if (store.isPlanClosed)
    return t("preferences.aldineAccount.problem.plan-closed");
  const held = subscription.value;
  if (!held) return undefined;
  if (held.status === "paused") return t("preferences.aldineAccount.paused");
  // After a refund, for example: there is a subscription, but no paid plan.
  if (isFree.value) return t("preferences.aldineAccount.restorePaid");
  if (held.status === "past_due") return t("preferences.aldineAccount.pastDue");
  if (held.endsAt)
    return t("preferences.aldineAccount.endsOn", {
      date: formatDate(held.endsAt),
    });
  if (!held.renewsAt) return undefined;
  const date = formatDate(held.renewsAt);
  return held.nextPlan
    ? t("preferences.aldineAccount.changesOn", {
        date,
        plan: planName(held.nextPlan) ?? "Octavo",
      })
    : t("preferences.aldineAccount.renewsOn", { date });
});

const canBuy = computed(
  () =>
    isDesktop &&
    usage.value &&
    (isFree.value || isTrying.value) &&
    !subscription.value,
);
/** Otherwise only the subscription's own page helps, or nothing does. */
const canChange = computed(
  () =>
    isDesktop &&
    !isFree.value &&
    planName(current.value) !== undefined &&
    subscription.value?.status === "active",
);

function actionFor({ id, paid }: OctavoContentPlan): PlanAction | undefined {
  if (!paid) return undefined;
  if (canBuy.value) return "choose";
  if (!canChange.value) return undefined;
  const isLarger = largerOctavoPlans(content.value, current.value).some(
    (plan) => plan.id === id,
  );
  // Cancelled, but not over: it can go on as it is or as a larger plan.
  if (subscription.value?.endsAt)
    return id === current.value ? "resume" : isLarger ? "upgrade" : undefined;
  const next = subscription.value?.nextPlan;
  if (id === current.value) return next ? "stayOn" : undefined;
  if (id === next) return undefined;
  return isLarger ? "upgrade" : "switchTo";
}

/** The plans that cost this account less, by `id`; null until that is known. */
const discounts = ref<Record<string, OctavoPlanDiscount> | null>(null);
// The use is read again whenever the plan may have changed, and a discount
// can come or go with it.
watch(
  () => store.usageUpdatedAt,
  async (updatedAt) => {
    if (updatedAt === null) return;
    const read = await store.planDiscounts();
    if (updatedAt === store.usageUpdatedAt) discounts.value = read;
  },
  { immediate: true },
);

/**
 * What a plan costs; Free is zero in the currency the others show. A price
 * that Octavo does not know is left out: the checkout shows it anyway.
 */
function monthlyPrice(plan: OctavoContentPlan) {
  const known = plan.paid
    ? plan.prices
    : content.value.plans.find(({ prices }) => prices)?.prices;
  if (!known) return undefined;
  const currency = octavoPriceIn(known, currencyStore.wanted).currency;
  const perMonth = (price: string) =>
    t("preferences.aldineAccount.perMonth", { price });
  const full = formatOctavoPrice(
    plan.paid ? known : { USD: "0", [currency]: "0" },
    currency,
    locale.value,
  );
  const discount = discounts.value?.[plan.id];
  const lower = formatOctavoLowerPrice(
    known,
    discount?.prices,
    currency,
    locale.value,
  );
  if (!discount || !lower) return { price: perMonth(full) };
  const { payments } = discount;
  return {
    price: perMonth(lower),
    full,
    ends:
      payments === null
        ? undefined
        : t(
            `preferences.aldineAccount.${payments === 1 ? "firstMonthOnly" : "firstMonthsOnly"}`,
            { count: payments, price: perMonth(full) },
          ),
  };
}

// Tells the system's region, which the currency follows by default.
void currencyStore.load();

const plans = computed(() => {
  const listed = content.value.plans.filter(
    ({ paid }) => paid || !store.isPlanClosed,
  );
  return listed.map((plan) => ({
    ...plan,
    action: actionFor(plan),
    isCurrent: plan.id === current.value,
    isLargest: plan === listed.at(-1),
    price: monthlyPrice(plan),
    startsOn:
      plan.id === subscription.value?.nextPlan && subscription.value.renewsAt
        ? formatDate(subscription.value.renewsAt, "medium")
        : undefined,
  }));
});
const isStarting = (plan: string) =>
  typeof pending.value === "object" && pending.value?.plan === plan;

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

const actionLabel = (action: PlanAction, plan: string) =>
  t(`preferences.aldineAccount.${action}`, { plan: nameOf(plan) });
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

function choose(action: PlanAction, plan: string): void {
  const held = trial.value;
  if (action !== "choose" || !held || held.state === "review") {
    void start(action, plan);
    return;
  }
  trialNotice.value = {
    plan,
    text: t(
      `preferences.aldineAccount.trial.${held.state === "active" ? "endsNow" : "isLost"}`,
    ),
  };
  isTrialNoticeOpen.value = true;
}

function continueToPayment(): void {
  isTrialNoticeOpen.value = false;
  if (trialNotice.value) void start("choose", trialNotice.value.plan);
}

function start(action: PlanAction, plan: string): Promise<void> {
  return run({ plan }, async () => {
    if (action === "choose") return store.checkout(plan);
    const preview = await store.previewPlan(plan);
    if (!preview.ok) return preview.problem;
    const endsAt = subscription.value?.endsAt;
    change.value = {
      action,
      plan,
      current: nameOf(current.value),
      next: planName(subscription.value?.nextPlan ?? "") ?? "Octavo",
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
  const { planValue, planPrice } = content.value.notes;
  // A full-width stop brings its own space.
  const gap = planValue?.endsWith("。") ? "" : " ";
  return [planValue, planPrice].filter((note) => note !== null).join(gap);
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
          Octavo {{ nameOf(current) }}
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
        <ExternalLinkIcon v-else data-icon="inline-start" />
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
          <ItemTitle class="flex-wrap gap-y-0">
            {{ plan.name }}
            <span
              v-if="plan.price && discounts"
              class="flex gap-1.5 font-normal whitespace-nowrap text-muted-foreground tabular-nums"
              :data-testid="`octavo-plan-${plan.id}-price`"
            >
              <OctavoPrice :price="plan.price.price" :full="plan.price.full" />
            </span>
            <Skeleton v-else-if="plan.price || isPending" class="h-4 w-20" />
          </ItemTitle>
          <ItemDescription v-if="plan.usage" class="line-clamp-none">
            {{ plan.usage }}
          </ItemDescription>
          <ItemDescription
            v-if="plan.price?.ends"
            class="line-clamp-none"
            :data-testid="`octavo-plan-${plan.id}-discount-ends`"
          >
            {{ plan.price.ends }}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Badge v-if="plan.isCurrent" variant="secondary">
            {{
              isTrying
                ? t("preferences.aldineAccount.trial.badge")
                : t("preferences.aldineAccount.currentPlan")
            }}
          </Badge>
          <Badge v-else-if="plan.startsOn" variant="outline">
            {{
              t("preferences.aldineAccount.startsOn", { date: plan.startsOn })
            }}
          </Badge>
          <Button
            v-if="plan.action"
            :data-testid="`octavo-plan-${plan.id}-action`"
            size="sm"
            :variant="plan.isLargest ? 'default' : 'outline'"
            :disabled="pending !== null || store.isPlanUpdating"
            @click="choose(plan.action, plan.id)"
          >
            <Spinner v-if="isStarting(plan.id)" data-icon="inline-start" />
            {{ actionLabel(plan.action, plan.id) }}
          </Button>
        </ItemActions>
      </Item>
    </ItemGroup>
    <div v-else-if="!store.usageProblem" class="flex flex-col gap-2">
      <Skeleton
        v-for="plan in content.plans"
        :key="plan.id"
        class="h-17 rounded-2xl"
      />
    </div>

    <p
      v-if="problem"
      data-testid="octavo-plan-problem"
      role="alert"
      class="text-sm text-destructive"
    >
      {{ t(`preferences.aldineAccount.problem.${problem}`) }}
    </p>
    <FieldDescription v-if="usage && planNote" data-testid="octavo-plan-note">
      {{ planNote }}
    </FieldDescription>
  </FieldSet>

  <AlertDialog v-model:open="isTrialNoticeOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ trialNotice ? actionLabel("choose", trialNotice.plan) : "" }}
        </AlertDialogTitle>
        <AlertDialogDescription data-testid="octavo-trial-notice">
          {{ trialNotice?.text }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <AlertDialogAction
          data-testid="octavo-trial-notice-continue"
          @click="continueToPayment"
        >
          {{ t("preferences.aldineAccount.trial.continue") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>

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
            {{
              t(`preferences.aldineAccount.effect.${change.action}`, {
                plan: nameOf(change.plan),
                current: change.current,
                next: change.next,
              })
            }}
          </span>
          <span v-if="change.resumesOn" class="block">
            {{
              t("preferences.aldineAccount.effect.resume", {
                date: change.resumesOn,
                plan: nameOf(change.plan),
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

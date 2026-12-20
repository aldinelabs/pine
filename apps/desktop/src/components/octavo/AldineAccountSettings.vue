<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import OctavoAllowanceRow from "@/components/octavo/OctavoAllowanceRow.vue";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { isDesktopClient } from "@/lib/clientRuntime";
import {
  ALDINE_ACCOUNT_NAME,
  type AldineAccountPage,
  type AldineAccountProblem,
} from "@/shared/aldineAccount";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";

/** Signing in to Aldine Account, and the Octavo plan that comes with it. */
const { locale, t } = useI18n();
const store = useAldineAccountStore();
const modelsStore = useModelsStore();
/** Signing in and paying happen in the browser of Pine's own computer. */
const isDesktop = isDesktopClient();
const problem = ref<AldineAccountProblem | null>(null);
const pending = ref<AldineAccountPage | "sign-out" | null>(null);

const isSigningIn = computed(() => store.status?.state === "signing-in");
const usage = computed(() => store.usage);
const models = computed(() =>
  modelsStore.models.filter(
    (model) => model.providerId === OCTAVO_ACCOUNT_PROVIDER_ID,
  ),
);

const accountTitle = computed(
  () => store.status?.name ?? store.status?.email ?? ALDINE_ACCOUNT_NAME,
);
const accountDescription = computed(() => {
  const { state, name, email } = store.status ?? {};
  if (state === "signed-in") return name ? email : undefined;
  if (!isDesktop) return t("preferences.aldineAccount.signInOnComputer");
  return state === "signing-in"
    ? t("preferences.aldineAccount.signingIn")
    : t("preferences.aldineAccount.description");
});

const planDescription = computed(() => {
  if (store.isPlanClosed)
    return t("preferences.aldineAccount.problem.plan-closed");
  const subscription = usage.value?.subscription;
  if (!subscription) return undefined;
  const date = (time: string) =>
    new Intl.DateTimeFormat(locale.value, { dateStyle: "long" }).format(
      new Date(time),
    );
  if (subscription.status === "past_due" && usage.value?.plan === "pro")
    return t("preferences.aldineAccount.pastDue");
  if (subscription.status === "paused")
    return t("preferences.aldineAccount.paused");
  // After a refund, for example: there is a subscription, but no Pro.
  if (usage.value?.plan === "free")
    return t("preferences.aldineAccount.restorePro");
  if (subscription.endsAt)
    return t("preferences.aldineAccount.endsOn", {
      date: date(subscription.endsAt),
    });
  return subscription.renewsAt
    ? t("preferences.aldineAccount.renewsOn", {
        date: date(subscription.renewsAt),
      })
    : undefined;
});

const updatedText = computed(() =>
  store.usageUpdatedAt === null
    ? ""
    : t("preferences.octavo.updatedAt", {
        time: new Intl.DateTimeFormat(locale.value, {
          timeStyle: "short",
        }).format(store.usageUpdatedAt),
      }),
);

watch(
  () => store.isSignedIn,
  (signedIn) => {
    if (signedIn) void store.loadUsage({ force: true });
  },
  { immediate: true },
);

/** Runs one action, showing what went wrong where the person looks. */
async function run(
  action: () => Promise<AldineAccountProblem | undefined>,
): Promise<void> {
  problem.value = null;
  try {
    const result = await action();
    problem.value = result === "cancelled" ? null : (result ?? null);
  } catch (error) {
    problem.value = "failed";
    console.error("[Pine] aldine-account", error);
  }
}

function signIn(): Promise<void> {
  const page = (done: "Done" | "Failed") => ({
    title: t(`preferences.aldineAccount.page${done}`),
    description: t(`preferences.aldineAccount.page${done}Description`),
  });
  return run(() =>
    store.signIn({ pages: { success: page("Done"), failure: page("Failed") } }),
  );
}

async function signOut(): Promise<void> {
  pending.value = "sign-out";
  await run(async () => {
    if (!(await store.signOut()))
      toast.warning(t("preferences.aldineAccount.signedOutOffline"), {
        id: "aldine-account-sign-out",
        description: t("preferences.aldineAccount.signedOutOfflineDescription"),
      });
    return undefined;
  });
  pending.value = null;
}

async function openPage(page: AldineAccountPage): Promise<void> {
  pending.value = page;
  await run(() => store.openPage(page));
  // There is a subscription the figures here do not show yet.
  if (problem.value === "already-subscribed")
    void store.loadUsage({ force: true });
  pending.value = null;
}
</script>

<template>
  <FieldGroup data-testid="aldine-account">
    <FieldSet>
      <FieldLegend variant="label" class="text-xs text-muted-foreground">
        {{ ALDINE_ACCOUNT_NAME }}
      </FieldLegend>
      <Field orientation="responsive">
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <FieldTitle data-testid="aldine-account-name">
            {{ accountTitle }}
          </FieldTitle>
          <FieldDescription v-if="accountDescription">
            {{ accountDescription }}
          </FieldDescription>
        </div>
        <div
          v-if="isDesktop"
          class="flex shrink-0 flex-wrap items-center gap-2"
        >
          <template v-if="store.isSignedIn">
            <Button
              data-testid="aldine-account-sign-out"
              variant="ghost"
              size="sm"
              :disabled="pending === 'sign-out'"
              @click="signOut"
            >
              <Spinner v-if="pending === 'sign-out'" data-icon="inline-start" />
              {{ t("preferences.aldineAccount.signOut") }}
            </Button>
            <Button
              data-testid="aldine-account-manage"
              variant="outline"
              size="sm"
              @click="openPage('account')"
            >
              {{ t("preferences.aldineAccount.manageAccount") }}
            </Button>
          </template>
          <Button
            v-else-if="isSigningIn"
            data-testid="aldine-account-cancel"
            variant="outline"
            size="sm"
            @click="store.cancelSignIn()"
          >
            <Spinner data-icon="inline-start" />
            {{ t("common.cancel") }}
          </Button>
          <Button
            v-else
            data-testid="aldine-account-sign-in"
            size="sm"
            @click="signIn"
          >
            {{ t("preferences.aldineAccount.signIn") }}
          </Button>
        </div>
      </Field>
      <p
        v-if="problem"
        data-testid="aldine-account-problem"
        role="alert"
        class="text-sm text-destructive"
      >
        {{ t(`preferences.aldineAccount.problem.${problem}`) }}
      </p>
    </FieldSet>

    <template v-if="store.isSignedIn">
      <FieldSeparator />

      <FieldSet>
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.aldineAccount.plan") }}
        </FieldLegend>
        <Field orientation="responsive">
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <FieldTitle v-if="usage" data-testid="aldine-account-plan">
              Octavo {{ t(`preferences.aldineAccount.${usage.plan}`) }}
            </FieldTitle>
            <template v-else-if="!store.usageProblem">
              <Skeleton class="h-5 w-24" />
              <Skeleton class="h-5 w-44" />
            </template>
            <FieldDescription
              v-if="planDescription"
              data-testid="aldine-account-renewal"
            >
              {{ planDescription }}
            </FieldDescription>
          </div>
          <template v-if="isDesktop">
            <template v-if="usage">
              <Button
                v-if="usage.plan === 'free' && !usage.subscription"
                data-testid="aldine-account-upgrade"
                size="sm"
                class="shrink-0"
                :disabled="pending === 'upgrade'"
                @click="openPage('upgrade')"
              >
                <Spinner
                  v-if="pending === 'upgrade'"
                  data-icon="inline-start"
                />
                {{ t("preferences.aldineAccount.upgrade") }}
              </Button>
              <Button
                v-if="usage.subscription"
                data-testid="aldine-account-subscription"
                variant="outline"
                size="sm"
                class="shrink-0"
                :disabled="pending === 'subscription'"
                @click="openPage('subscription')"
              >
                <Spinner
                  v-if="pending === 'subscription'"
                  data-icon="inline-start"
                />
                {{ t("preferences.aldineAccount.manageSubscription") }}
              </Button>
            </template>
            <!-- The field sets its own children's width to auto. -->
            <div v-else-if="!store.usageProblem" class="shrink-0">
              <Skeleton class="h-7 w-28" />
            </div>
          </template>
        </Field>
      </FieldSet>

      <FieldSeparator v-if="!store.isPlanClosed" />

      <FieldSet v-if="!store.isPlanClosed" data-testid="aldine-account-usage">
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.octavo.usageGroup") }}
        </FieldLegend>
        <FieldGroup class="gap-4">
          <template v-if="usage">
            <OctavoAllowanceRow
              v-for="window in usage.windows"
              :id="window.id"
              :key="window.id"
              :allowance="window"
            />
            <OctavoAllowanceRow
              v-if="usage.search"
              id="search"
              :allowance="usage.search"
            />
          </template>
          <template v-else-if="!store.usageProblem">
            <!-- As tall as one allowance: its line, bar and reset. -->
            <div v-for="row in 2" :key="row" class="flex flex-col gap-1.5">
              <Skeleton class="h-5 w-full" />
              <Skeleton class="h-1.5 w-full" />
              <Skeleton class="h-5 w-32" />
            </div>
          </template>
          <p
            v-if="store.usageProblem"
            data-testid="aldine-account-usage-problem"
            class="text-sm text-muted-foreground"
          >
            {{ t(`preferences.aldineAccount.problem.${store.usageProblem}`) }}
          </p>
          <div class="flex items-center justify-between gap-4">
            <FieldDescription>{{ updatedText }}</FieldDescription>
            <Button
              data-testid="aldine-account-refresh"
              variant="outline"
              size="sm"
              :disabled="store.isLoadingUsage"
              @click="store.loadUsage({ force: true })"
            >
              <Spinner v-if="store.isLoadingUsage" data-icon="inline-start" />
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
          data-testid="aldine-account-models"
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
</template>

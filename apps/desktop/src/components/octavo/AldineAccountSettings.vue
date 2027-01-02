<script setup lang="ts">
import {
  ExternalLinkIcon,
  ListChecksIcon,
  LogInIcon,
  LogOutIcon,
  RefreshCwIcon,
} from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { handleError } from "@/app/errors/errorHandler";
import OctavoAllowanceRow from "@/components/octavo/OctavoAllowanceRow.vue";
import OctavoCreditsSettings from "@/components/octavo/OctavoCreditsSettings.vue";
import OctavoPlanSettings from "@/components/octavo/OctavoPlanSettings.vue";
import OctavoReferralSettings from "@/components/octavo/OctavoReferralSettings.vue";
import ModelTierBadge from "@/components/models/ModelTierBadge.vue";
import { signInPages } from "@/components/octavo/signInPages";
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
import { useOctavoContent } from "@/composables/useOctavoContent";
import { useOctavoReferrals } from "@/composables/useOctavoReferrals";
import { isDesktopClient } from "@/lib/clientRuntime";
import { type AldineAccountProblem } from "@/shared/aldineAccount";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import UserAvatar from "@/components/users/UserAvatar.vue";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";
import { useOctavoSetupStore } from "@/stores/octavoSetup";

/** Signing in to Aldine Account, and the Octavo plan that comes with it. */
const { locale, t } = useI18n();
const store = useAldineAccountStore();
const modelsStore = useModelsStore();
const setupStore = useOctavoSetupStore();
const { content, refresh: refreshContent } = useOctavoContent();
const { isOffered: offersReferrals, shown: referrals } = useOctavoReferrals();
/** Signing in and paying happen in the browser of Pine's own computer. */
const isDesktop = isDesktopClient();
const problem = ref<AldineAccountProblem | null>(null);
const isSigningOut = ref(false);

const isSigningIn = computed(() => store.status?.state === "signing-in");
const usage = computed(() => store.usage);
/** Everything the account can use, by the kind of work it is for. */
const modelGroups = computed(() => {
  const ofAccount = <Model extends { providerId: string }>(
    models: readonly Model[],
  ) =>
    models.filter((model) => model.providerId === OCTAVO_ACCOUNT_PROVIDER_ID);
  const chat = ofAccount(modelsStore.models);
  return [
    {
      label: t("preferences.aldineAccount.usageKind.chat"),
      models: chat.filter((model) => !model.specialized),
    },
    {
      label: t("preferences.groups.modelRoles"),
      models: chat.filter((model) => model.specialized),
    },
    {
      label: t("preferences.aldineAccount.usageKind.image"),
      models: ofAccount(modelsStore.imageModels),
    },
    {
      label: t("preferences.aldineAccount.usageKind.video"),
      models: ofAccount(modelsStore.videoModels),
    },
    {
      label: t("preferences.aldineAccount.usageKind.decisions"),
      models: ofAccount(modelsStore.decisionsModels),
    },
  ].filter(({ models }) => models.length > 0);
});

const accountTitle = computed(
  () =>
    store.status?.name ??
    store.status?.email ??
    t("preferences.aldineAccount.name"),
);
const accountDescription = computed(() => {
  const { state, name, email } = store.status ?? {};
  if (state === "signed-in") return name ? email : undefined;
  if (!isDesktop) return t("preferences.aldineAccount.signInOnComputer");
  return state === "signing-in"
    ? t("preferences.aldineAccount.signingIn")
    : t("preferences.aldineAccount.description");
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
    if (!signedIn) return;
    void store.loadUsage({ force: true });
    void refreshContent();
  },
  { immediate: true },
);

// No placeholder while it is read: for most accounts there is nothing to show.
watch(
  offersReferrals,
  (isOffered) => {
    if (isOffered) void store.loadReferrals();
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
  return run(() => store.signIn({ pages: signInPages(t) }));
}

/** Asks as after signing in, with the list of what changes. */
const isLoadingSetup = ref(false);
async function offerSetup(): Promise<void> {
  isLoadingSetup.value = true;
  try {
    await setupStore.offer();
  } catch (error) {
    handleError(error, {
      id: "octavo-setup",
      title: t("preferences.aldineAccount.problem.unreachable"),
    });
  } finally {
    isLoadingSetup.value = false;
  }
}

async function signOut(): Promise<void> {
  isSigningOut.value = true;
  await run(async () => {
    if (!(await store.signOut()))
      toast.warning(t("preferences.aldineAccount.signedOutOffline"), {
        id: "aldine-account-sign-out",
        description: t("preferences.aldineAccount.signedOutOfflineDescription"),
      });
    return undefined;
  });
  isSigningOut.value = false;
}
</script>

<template>
  <FieldGroup data-testid="aldine-account">
    <FieldSet>
      <FieldLegend variant="label" class="text-xs text-muted-foreground">
        {{ t("preferences.aldineAccount.name") }}
      </FieldLegend>
      <Field orientation="responsive">
        <div class="flex min-w-0 flex-1 items-center gap-3">
          <UserAvatar
            v-if="store.isSignedIn"
            :name="accountTitle"
            :avatar="null"
            :picture="store.status?.picture"
            color="green"
          />
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <FieldTitle data-testid="aldine-account-name">
              {{ accountTitle }}
            </FieldTitle>
            <FieldDescription v-if="accountDescription">
              {{ accountDescription }}
            </FieldDescription>
          </div>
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
              :disabled="isSigningOut"
              @click="signOut"
            >
              <Spinner v-if="isSigningOut" data-icon="inline-start" />
              <LogOutIcon v-else data-icon="inline-start" />
              {{ t("preferences.aldineAccount.signOut") }}
            </Button>
            <Button
              data-testid="aldine-account-manage"
              variant="outline"
              size="sm"
              @click="run(() => store.openPage('account'))"
            >
              <ExternalLinkIcon data-icon="inline-start" />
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
            <LogInIcon data-icon="inline-start" />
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

      <OctavoPlanSettings>
        <FieldGroup
          v-if="!store.isPlanClosed"
          data-testid="aldine-account-usage"
          class="gap-4"
        >
          <template v-if="usage">
            <OctavoAllowanceRow
              v-for="window in usage.windows"
              :id="window.id"
              :key="window.id"
              :allowance="window"
              :has-credits="Boolean(usage.credits)"
              :ends="usage.trial?.state === 'active'"
            />
          </template>
          <template v-else-if="!store.usageProblem">
            <!-- As tall as one allowance: its line, bar and reset. -->
            <div class="flex flex-col gap-1.5">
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
              <RefreshCwIcon v-else data-icon="inline-start" />
              {{ t("preferences.octavo.refresh") }}
            </Button>
          </div>
        </FieldGroup>
      </OctavoPlanSettings>

      <template v-if="usage?.testModels">
        <FieldSeparator />

        <FieldSet data-testid="aldine-account-test-models">
          <FieldLegend variant="label" class="text-xs text-muted-foreground">
            {{ t("preferences.aldineAccount.testModels") }}
          </FieldLegend>
          <FieldDescription>
            {{ t("preferences.aldineAccount.testModelsDescription") }}
          </FieldDescription>
          <!-- A limit resets together with the week, unless it is a single amount. -->
          <OctavoAllowanceRow
            v-for="model in usage.testModels"
            id="week"
            :key="`${model.kind}:${model.id}`"
            :name="model.name"
            :allowance="model"
            :is-one-time="model.once"
          />
        </FieldSet>
      </template>

      <!-- An Octavo that tells no credits sells none. -->
      <template v-if="store.hasCredits">
        <FieldSeparator />

        <OctavoCreditsSettings />
      </template>

      <template v-if="referrals">
        <FieldSeparator />

        <OctavoReferralSettings v-bind="referrals" />
      </template>

      <FieldSeparator />

      <FieldSet>
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.octavo.modelsGroup") }}
        </FieldLegend>
        <Field v-if="setupStore.setup" orientation="responsive">
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <FieldTitle>{{ t("models.octavoSetup.name") }}</FieldTitle>
            <FieldDescription>
              {{ t("models.octavoSetup.summary") }}
            </FieldDescription>
          </div>
          <Button
            data-testid="aldine-account-setup"
            variant="outline"
            size="sm"
            class="shrink-0"
            aria-haspopup="dialog"
            :disabled="isLoadingSetup"
            @click="offerSetup"
          >
            <Spinner v-if="isLoadingSetup" data-icon="inline-start" />
            <ListChecksIcon v-else data-icon="inline-start" />
            {{ t("models.octavoSetup.apply") }}
          </Button>
        </Field>
        <dl
          v-if="modelGroups.length > 0"
          data-testid="aldine-account-models"
          class="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[8rem_1fr] sm:gap-y-3"
        >
          <template v-for="group in modelGroups" :key="group.label">
            <dt class="text-muted-foreground">{{ group.label }}</dt>
            <dd class="flex flex-wrap gap-2 max-sm:mb-2">
              <span
                v-for="model in group.models"
                :key="model.id"
                class="inline-flex items-center gap-1"
              >
                <Badge variant="secondary">{{ model.name }}</Badge>
                <ModelTierBadge :tier="model.tier" :is-test="model.isTest" />
              </span>
            </dd>
          </template>
        </dl>
        <FieldDescription v-else>
          {{ t("preferences.octavo.noModels") }}
        </FieldDescription>
        <FieldDescription
          v-if="modelGroups.length > 0 && content.notes.planValue"
          data-testid="aldine-account-models-value"
        >
          {{ content.notes.planValue }}
        </FieldDescription>
      </FieldSet>
    </template>
  </FieldGroup>
</template>

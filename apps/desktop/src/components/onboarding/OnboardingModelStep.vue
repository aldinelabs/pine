<script setup lang="ts">
import { CircleCheckIcon, KeyRoundIcon } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import ModelPickerDialog from "@/components/models/ModelPickerDialog.vue";
import ProviderIcon from "@/components/models/ProviderIcon.vue";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useAldineSignIn } from "@/composables/useAldineSignIn";
import { isDesktopClient } from "@/lib/clientRuntime";
import { isOctavoProvider } from "@/shared/octavo";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";
import { useOnboardingStore } from "@/stores/onboarding";

/** The two ways to a model, side by side; either is done once it works. */
const { t, locale } = useI18n();
const onboarding = useOnboardingStore();
const accountStore = useAldineAccountStore();
const modelsStore = useModelsStore();
const signIn = useAldineSignIn();
/** Signing in happens in the browser of Pine's own computer. */
const isDesktop = isDesktopClient();

onMounted(() => void accountStore.connect());

const isSigningIn = computed(() => accountStore.status?.state === "signing-in");
/** The models follow a sign-in after a moment, or once Octavo is reachable. */
const isAccountReady = computed(
  () =>
    accountStore.isSignedIn &&
    modelsStore.availableModels.some(({ providerId }) =>
      isOctavoProvider(providerId),
    ),
);
const accountText = computed(() => {
  if (accountStore.isSignedIn)
    return isAccountReady.value
      ? t("onboarding.model.signedInAs", {
          name:
            accountStore.status?.name ??
            accountStore.status?.email ??
            t("preferences.aldineAccount.name"),
        })
      : t("onboarding.model.modelsPending");
  if (!isDesktop) return t("preferences.aldineAccount.signInOnComputer");
  if (isSigningIn.value) return t("preferences.aldineAccount.signingIn");
  return t("onboarding.model.accountDescription");
});

const isLoadingModels = ref(false);
async function loadAccountModels(): Promise<void> {
  isLoadingModels.value = true;
  try {
    await modelsStore.loadWithOctavo();
  } catch (error) {
    console.error("[Pine] onboarding", error);
  } finally {
    isLoadingModels.value = false;
  }
}

/** Providers of the person's own that bring a model for conversations. */
const ownProviders = computed(() => {
  const used = new Set(
    modelsStore.availableModels.map(({ providerId }) => providerId),
  );
  return modelsStore.configuredProviders.filter(
    ({ id }) => !isOctavoProvider(id) && used.has(id),
  );
});
const ownText = computed(() =>
  ownProviders.value.length > 0
    ? t("onboarding.model.connectedTo", {
        providers: new Intl.ListFormat(locale.value).format(
          ownProviders.value.map(({ name }) => name),
        ),
      })
    : t("onboarding.model.ownDescription"),
);

const isPickerOpen = ref(false);
/** The provider list first; once something is connected, its models. */
const pickerView = ref<"models" | "providers">("providers");
function openPicker(view: "models" | "providers"): void {
  pickerView.value = view;
  isPickerOpen.value = true;
}
function setPickerOpen(open: boolean): void {
  // It comes back after connecting a provider, to pick one of its models.
  if (open && onboarding.hasModel) pickerView.value = "models";
  isPickerOpen.value = open;
}
</script>

<template>
  <ItemGroup class="gap-3">
    <!-- A server has no accounts. -->
    <Item
      v-if="accountStore.isAvailable || accountStore.status === null"
      variant="outline"
      data-testid="onboarding-account"
      :data-connected="isAccountReady"
    >
      <ItemMedia variant="icon">
        <ProviderIcon provider-id="octavo" mono />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{{ t("onboarding.model.accountTitle") }}</ItemTitle>
        <template v-if="accountStore.status === null">
          <Skeleton class="h-5 w-full" />
          <Skeleton class="h-5 w-2/3" />
        </template>
        <ItemDescription v-else class="line-clamp-none">
          {{ accountText }}
        </ItemDescription>
      </ItemContent>
      <ItemActions
        v-if="accountStore.status !== null"
        class="max-sm:basis-full max-sm:justify-end"
      >
        <span
          v-if="isAccountReady"
          data-testid="onboarding-account-connected"
          class="flex items-center gap-1.5 text-sm font-medium"
        >
          <CircleCheckIcon
            class="size-4 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          {{ t("providers.connected") }}
        </span>
        <Button
          v-else-if="accountStore.isSignedIn"
          data-testid="onboarding-account-retry"
          type="button"
          variant="outline"
          :disabled="isLoadingModels"
          @click="loadAccountModels"
        >
          <Spinner v-if="isLoadingModels" data-icon="inline-start" />
          {{ t("onboarding.model.loadModels") }}
        </Button>
        <Button
          v-else-if="isDesktop && isSigningIn"
          data-testid="onboarding-account-cancel"
          type="button"
          variant="outline"
          @click="accountStore.cancelSignIn()"
        >
          <Spinner data-icon="inline-start" />
          {{ t("common.cancel") }}
        </Button>
        <Button
          v-else-if="isDesktop"
          data-testid="onboarding-account-sign-in"
          type="button"
          variant="outline"
          @click="signIn"
        >
          {{ t("preferences.aldineAccount.signIn") }}
        </Button>
      </ItemActions>
    </Item>

    <Item
      variant="outline"
      data-testid="onboarding-own"
      :data-connected="ownProviders.length > 0"
    >
      <ItemMedia variant="icon"><KeyRoundIcon aria-hidden="true" /></ItemMedia>
      <ItemContent>
        <ItemTitle>{{ t("onboarding.model.ownTitle") }}</ItemTitle>
        <ItemDescription class="line-clamp-none">{{ ownText }}</ItemDescription>
      </ItemContent>
      <ItemActions class="max-sm:basis-full max-sm:justify-end">
        <span
          v-if="ownProviders.length > 0"
          data-testid="onboarding-own-connected"
          class="flex items-center gap-1.5 text-sm font-medium"
        >
          <CircleCheckIcon
            class="size-4 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          {{ t("providers.connected") }}
        </span>
        <Button
          v-else
          data-testid="onboarding-own-connect"
          type="button"
          variant="outline"
          aria-haspopup="dialog"
          @click="openPicker('providers')"
        >
          {{ t("onboarding.model.ownAction") }}
        </Button>
      </ItemActions>
    </Item>

    <!-- Messages can only be sent once a model is picked. -->
    <Item
      v-if="onboarding.hasModel"
      variant="muted"
      data-testid="onboarding-current-model"
    >
      <ItemContent>
        <ItemTitle>{{ t("models.current") }}</ItemTitle>
        <ItemDescription class="flex items-center gap-1.5">
          <ProviderIcon
            v-if="modelsStore.selectedModel"
            mono
            class="size-4 shrink-0"
            :provider-id="modelsStore.selectedModel.providerId"
            :provider-name="modelsStore.selectedModel.providerName"
          />
          <span class="truncate">{{
            modelsStore.selectedModel?.name ?? t("onboarding.model.noneChosen")
          }}</span>
        </ItemDescription>
      </ItemContent>
      <ItemActions class="max-sm:basis-full max-sm:justify-end">
        <Button
          data-testid="onboarding-choose-model"
          type="button"
          variant="outline"
          aria-haspopup="dialog"
          @click="openPicker('models')"
        >
          {{ t("project.composer.selectModel") }}
        </Button>
      </ItemActions>
    </Item>
  </ItemGroup>

  <ModelPickerDialog
    :open="isPickerOpen"
    :initial-view="pickerView"
    :offers-plans="false"
    @update:open="setPickerOpen"
  />
</template>

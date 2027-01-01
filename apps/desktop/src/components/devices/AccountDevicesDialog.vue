<script setup lang="ts">
import {
  CloudIcon,
  GlobeIcon,
  LockIcon,
  LogInIcon,
  MonitorIcon,
  ServerIcon,
  TrashIcon,
} from "@lucide/vue";
import { useIntervalFn } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { cloudStateOf } from "@/composables/useEnvironments";
import { usePlanFeature } from "@/composables/usePlanFeature";
import type { AccountDeviceView } from "@/shared/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useDeviceLinksStore } from "@/stores/deviceLinks";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { deviceWindowTexts } from "./deviceWindowTexts";

/** The account's devices: opens another one's Pine, or takes one out. */
const isOpen = defineModel<boolean>("open", { required: true });

/** Devices come online and go while the list is open. */
const RELOAD_MS = 15_000;
const ICONS = {
  desktop: MonitorIcon,
  server: ServerIcon,
  cloud: CloudIcon,
  web: GlobeIcon,
};

const { t, locale } = useI18n();
const store = useDeviceLinksStore();
const account = useAldineAccountStore();
const signIn = useAldineSignIn();
const offer = useOctavoOfferStore();
const neededCloud = usePlanFeature("pineCloud");
/** Pine Cloud, listed for its plan where this account does not have it. */
const lockedCloud = computed(() =>
  devices.value.some(({ kind }) => kind === "cloud")
    ? undefined
    : neededCloud.value,
);

function viewPlans(plan: string): void {
  isOpen.value = false;
  offer.shown = plan;
}
/** Kept after the question closes: its action closes it before it runs. */
const removing = ref<AccountDeviceView>();
const isRemoveOpen = ref(false);
const isBusy = ref(false);

const isSigningIn = computed(() => account.status?.state === "signing-in");
const devices = computed(() =>
  store.result?.status === "ready"
    ? [...store.result.devices].sort(
        (a, b) =>
          Number(b.isThisDevice) - Number(a.isThisDevice) ||
          Number(b.isOnline) - Number(a.isOnline) ||
          b.lastSeenAt - a.lastSeenAt,
      )
    : [],
);
const hasOthers = computed(() =>
  devices.value.some(({ isThisDevice }) => !isThisDevice),
);

/** Someone took this computer out; the list is of the others then. */
const isListed = computed(() =>
  devices.value.some(({ isThisDevice }) => isThisDevice),
);

const reload = useIntervalFn(() => void store.load(), RELOAD_MS, {
  immediate: false,
});
watch(
  [isOpen, () => account.isSignedIn],
  ([open, isSignedIn]) => {
    reload.pause();
    if (!open) return;
    void account.connect().then(() => account.loadUsage());
    store.reset();
    if (!isSignedIn) return;
    void store.load();
    reload.resume();
  },
  { immediate: true },
);

const dateFormat = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
);

const nameOf = ({ kind, name }: AccountDeviceView): string =>
  kind === "cloud" ? t("environments.cloud") : name;

/** Pine Cloud is reached while it sleeps, but nothing runs there. */
const isRunning = ({ isOnline, cloud }: AccountDeviceView): boolean =>
  isOnline && (!cloud || cloud.state === "awake");

function detail(device: AccountDeviceView): string {
  if (device.kind === "cloud") {
    const state = cloudStateOf(device.cloud);
    if (!device.isOnline) return t("environments.unavailable.offline");
    return state
      ? t(`environments.cloudState.${state}`)
      : t("environments.available");
  }
  if (device.isThisDevice) return t("deviceLinks.device.thisDevice");
  if (device.kind === "web") return t("deviceLinks.device.browser");
  if (!device.host) return t("deviceLinks.device.remoteOff");
  return t("deviceLinks.device.lastSeenAt", {
    date: dateFormat.value.format(device.lastSeenAt),
  });
}

async function openDevice(device: AccountDeviceView): Promise<void> {
  const isCloud = device.kind === "cloud";
  try {
    await store.open({
      id: device.id,
      name: nameOf(device),
      texts: deviceWindowTexts(
        t,
        locale.value,
        isCloud,
        neededCloud.value?.notice,
      ),
    });
    isOpen.value = false;
  } catch (error) {
    handleError(error, {
      id: "device-links.open",
      title: t("deviceLinks.errors.open"),
    });
  }
}

function askToRemove(device: AccountDeviceView): void {
  removing.value = device;
  isRemoveOpen.value = true;
}

async function remove(): Promise<void> {
  const device = removing.value;
  if (!device || isBusy.value) return;
  isBusy.value = true;
  try {
    await store.remove(device.id);
  } catch (error) {
    handleError(error, {
      id: "device-links.remove",
      title: t("deviceLinks.errors.remove"),
    });
  } finally {
    isBusy.value = false;
  }
}

function retry(): void {
  store.reset();
  void store.load();
}
</script>

<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="sm:max-w-lg" data-testid="account-devices">
      <DialogHeader>
        <DialogTitle>{{ t("deviceLinks.dialog.title") }}</DialogTitle>
        <DialogDescription>
          {{ t("deviceLinks.dialog.description") }}
        </DialogDescription>
      </DialogHeader>

      <Item
        v-if="!account.isSignedIn"
        variant="outline"
        data-testid="account-devices-sign-in"
      >
        <ItemContent class="min-w-56">
          <ItemTitle>{{ t("deviceLinks.dialog.signInTitle") }}</ItemTitle>
          <ItemDescription class="line-clamp-none">
            {{
              isSigningIn
                ? t("preferences.aldineAccount.signingIn")
                : t("deviceLinks.dialog.signInDescription")
            }}
          </ItemDescription>
        </ItemContent>
        <ItemActions class="ml-auto">
          <Button
            v-if="isSigningIn"
            type="button"
            variant="outline"
            size="sm"
            @click="account.cancelSignIn()"
          >
            <Spinner data-icon="inline-start" />
            {{ t("common.cancel") }}
          </Button>
          <Button v-else type="button" size="sm" @click="signIn">
            <LogInIcon data-icon="inline-start" />
            {{ t("preferences.aldineAccount.signIn") }}
          </Button>
        </ItemActions>
      </Item>

      <!-- As high as two devices, the fewest that are of use. -->
      <div
        v-else-if="!store.result"
        class="flex flex-col gap-2"
        data-testid="account-devices-loading"
      >
        <Skeleton v-for="row in 2" :key="row" class="h-16 rounded-lg" />
      </div>

      <div
        v-else-if="store.result.status !== 'ready'"
        class="flex min-h-34 flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground"
        role="alert"
        data-testid="account-devices-failed"
      >
        {{ t("deviceLinks.dialog.failed") }}
        <Button type="button" variant="outline" size="sm" @click="retry">
          {{ t("deviceLinks.retry") }}
        </Button>
      </div>

      <template v-else>
        <ItemGroup class="max-h-96 gap-2 overflow-y-auto">
          <Item
            v-for="device in devices"
            :key="device.id"
            variant="muted"
            size="sm"
            class="min-h-16 flex-nowrap"
            data-testid="account-device"
          >
            <ItemMedia variant="icon">
              <component :is="ICONS[device.kind]" />
            </ItemMedia>
            <ItemContent class="min-w-0">
              <ItemTitle class="w-full">
                <span class="truncate">{{ nameOf(device) }}</span>
                <Badge
                  v-if="isRunning(device) && !device.isThisDevice"
                  variant="secondary"
                >
                  {{ t("preferences.relayRemote.online") }}
                </Badge>
              </ItemTitle>
              <ItemDescription class="truncate">
                {{ detail(device) }}
              </ItemDescription>
            </ItemContent>
            <ItemActions v-if="!device.isThisDevice">
              <Button
                v-if="device.host || device.kind === 'cloud'"
                type="button"
                variant="outline"
                size="sm"
                data-testid="account-device-open"
                @click="openDevice(device)"
              >
                {{ t("deviceLinks.device.open") }}
              </Button>
              <Button
                v-if="device.kind !== 'cloud'"
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="t('deviceLinks.device.remove')"
                :disabled="isBusy"
                data-testid="account-device-remove"
                @click="askToRemove(device)"
              >
                <TrashIcon />
              </Button>
            </ItemActions>
          </Item>
          <Item
            v-if="lockedCloud"
            variant="outline"
            size="sm"
            class="min-h-16 flex-nowrap"
            data-testid="account-device-locked-cloud"
          >
            <ItemMedia variant="icon"><CloudIcon /></ItemMedia>
            <ItemContent class="min-w-0">
              <ItemTitle>{{ t("environments.cloud") }}</ItemTitle>
              <ItemDescription class="line-clamp-none">
                {{ lockedCloud.notice }}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button
                type="button"
                variant="outline"
                size="sm"
                @click="viewPlans(lockedCloud.plan)"
              >
                <LockIcon data-icon="inline-start" />
                {{ t("preferences.aldineAccount.viewPlans") }}
              </Button>
            </ItemActions>
          </Item>
        </ItemGroup>
        <p
          v-if="!isListed"
          class="text-sm text-amber-600 dark:text-amber-400"
          data-testid="account-devices-not-listed"
        >
          {{ t("deviceLinks.dialog.notListed") }}
        </p>
        <p v-else-if="!hasOthers" class="text-sm text-muted-foreground">
          {{ t("deviceLinks.dialog.empty") }}
        </p>
      </template>
    </DialogContent>
  </Dialog>

  <AlertDialog v-model:open="isRemoveOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{
            t("deviceLinks.device.removeTitle", { name: removing?.name ?? "" })
          }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("deviceLinks.device.removeDescription") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <AlertDialogAction
          variant="destructive"
          data-testid="account-device-confirm-remove"
          @click="remove"
        >
          {{ t("deviceLinks.device.remove") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

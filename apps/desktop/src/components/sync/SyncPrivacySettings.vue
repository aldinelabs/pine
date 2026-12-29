<script setup lang="ts">
import { useIntervalFn } from "@vueuse/core";
import {
  FingerprintIcon,
  KeyRoundIcon,
  LockIcon,
  MonitorSmartphoneIcon,
  Trash2Icon,
} from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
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
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { useSyncFormat } from "@/composables/useSyncFormat";
import { useSyncRequest } from "@/composables/useSyncRequest";
import { isWebClient } from "@/lib/clientRuntime";
import type {
  SyncLockView,
  SyncPasskeyPurpose,
  SyncPrivacy,
} from "@/shared/accountSyncApi";
import { useAccountSyncStore } from "@/stores/accountSync";
import PrivateModeDialog from "./PrivateModeDialog.vue";

/** Private mode: turning it on, the ways to unlock, and unlocking. */
const { t } = useI18n();
const { time } = useSyncFormat();
const { isBusy, run } = useSyncRequest();
const sync = useAccountSyncStore();
/** Keys and codes never leave the computer that runs Pine. */
const isWeb = computed(() => isWebClient() && !sync.isCloud);
const privacy = ref<SyncPrivacy>();
const isWizardOpen = ref(false);
const recoveryCode = ref("");
const codes = ref<Record<string, string>>({});
/** Kept after the dialog closes: its action closes it before the click runs. */
const removing = ref<SyncLockView>();
const isRemoveOpen = ref(false);
const isRemoveDeviceOpen = ref(false);

const LOCK_ICONS = {
  device: MonitorSmartphoneIcon,
  passkey: FingerprintIcon,
  recovery: KeyRoundIcon,
};
const REQUESTS_MS = 5_000;

/** The browser waits for the code now, not another device. */
const isPasskeyPageOpen = ref(false);

const isPrivate = computed(() => sync.status?.keyMode === "private");
const isLocked = computed(() => sync.status?.isLocked === true);
const hasPasskeys = computed(
  () => privacy.value?.locks.some(({ kind }) => kind === "passkey") ?? false,
);
const lockName = (lock: SyncLockView) =>
  lock.kind === "recovery" ? t("preferences.sync.recoveryCode") : lock.name;

async function load(): Promise<void> {
  if (isWeb.value || !isPrivate.value) return;
  privacy.value =
    (await window.pine?.accountSync?.privacy().catch(() => undefined)) ??
    privacy.value;
}
watch(() => sync.status, load, { immediate: true });
// Another device can ask at any time while this page is open.
useIntervalFn(() => void load(), REQUESTS_MS);

async function unlock(): Promise<void> {
  const code = recoveryCode.value.trim();
  if (!code || !(await run((api) => api.unlock(code)))) return;
  recoveryCode.value = "";
  toast.success(t("preferences.sync.unlocked"));
}

async function askDevice(): Promise<void> {
  isPasskeyPageOpen.value = false;
  await run((api) => api.requestUnlock());
  await load();
}

async function openPasskeyPage(purpose: SyncPasskeyPurpose): Promise<void> {
  const page = await run((api) => api.openPasskeyPage(purpose));
  if (page?.url) window.open(page.url, "_blank", "noopener");
  isPasskeyPageOpen.value = page !== undefined;
  await load();
}

async function answer(id: string, code: string | null): Promise<void> {
  if (await run((api) => api.answerUnlock({ id, code })))
    codes.value = { ...codes.value, [id]: "" };
  await load();
}

function openRemove(lock: SyncLockView): void {
  removing.value = lock;
  // A device keeps the key it has, so only a new key shuts it out.
  if (lock.kind === "device") isRemoveDeviceOpen.value = true;
  else isRemoveOpen.value = true;
}

async function remove(): Promise<void> {
  const lock = removing.value;
  if (!lock) return;
  await run((api) => api.removeLock(lock.id));
  await load();
}
</script>

<template>
  <FieldGroup data-testid="sync-privacy">
    <FieldDescription v-if="isWeb">
      {{ t("preferences.sync.privateOnComputer") }}
    </FieldDescription>

    <!-- Only a person's own device changes how the account is protected. -->
    <FieldDescription
      v-else-if="sync.isCloud && !isLocked"
      data-testid="sync-cloud-privacy"
    >
      {{ isPrivate ? t("sync.cloud.privateOn") : t("sync.cloud.privateOff") }}
    </FieldDescription>

    <Field v-else-if="!isPrivate" orientation="horizontal">
      <FieldDescription class="min-w-0 flex-1">
        {{ t("preferences.sync.privateOff") }}
        <template v-if="!sync.isOn">
          {{
            sync.hasProjects
              ? t("preferences.sync.privateNeedsSync")
              : t("preferences.sync.privateNeedsSettings")
          }}
        </template>
      </FieldDescription>
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="shrink-0"
        data-testid="private-mode-open"
        :disabled="!sync.isOn || !sync.status?.keyMode"
        @click="isWizardOpen = true"
      >
        <LockIcon data-icon="inline-start" />
        {{ t("preferences.sync.privateTurnOn") }}
      </Button>
    </Field>

    <template v-else-if="isLocked">
      <Item variant="outline" role="status" data-testid="sync-locked">
        <ItemMedia variant="icon">
          <LockIcon class="text-amber-600 dark:text-amber-400" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{{ t("preferences.sync.lockedTitle") }}</ItemTitle>
          <ItemDescription class="line-clamp-none">
            {{ t("preferences.sync.lockedDescription") }}
          </ItemDescription>
          <ItemDescription
            v-if="sync.isCloud"
            class="line-clamp-none"
            data-testid="sync-cloud-notice"
          >
            {{ t("sync.cloud.unlockNotice") }}
          </ItemDescription>
        </ItemContent>
      </Item>
      <form @submit.prevent="unlock">
        <Field>
          <FieldLabel for="sync-recovery-code">
            {{ t("preferences.sync.recoveryCode") }}
          </FieldLabel>
          <div class="flex items-center gap-2">
            <Input
              id="sync-recovery-code"
              v-model="recoveryCode"
              class="min-w-0 flex-1 font-mono"
              autocomplete="off"
              spellcheck="false"
            />
            <Button
              type="submit"
              data-testid="sync-unlock"
              :disabled="!recoveryCode.trim() || isBusy"
            >
              {{ t("preferences.sync.unlock") }}
            </Button>
          </div>
        </Field>
      </form>
      <Item
        v-if="privacy?.waiting?.code"
        variant="muted"
        role="status"
        data-testid="sync-waiting"
      >
        <ItemContent>
          <ItemTitle>
            {{
              isPasskeyPageOpen
                ? t("preferences.sync.passkeyWaitingTitle")
                : t("preferences.sync.waitingTitle")
            }}
          </ItemTitle>
          <p class="py-1 font-mono text-2xl tracking-widest select-all">
            {{ privacy.waiting.code }}
          </p>
          <ItemDescription class="line-clamp-none">
            {{
              isPasskeyPageOpen
                ? t("preferences.sync.passkeyWaitingDescription")
                : t("preferences.sync.waitingDescription")
            }}
          </ItemDescription>
        </ItemContent>
      </Item>
      <div
        v-if="hasPasskeys || !privacy?.waiting?.code"
        class="flex flex-wrap items-center gap-3"
      >
        <Button
          v-if="hasPasskeys"
          type="button"
          variant="outline"
          size="sm"
          data-testid="sync-unlock-passkey"
          :disabled="isBusy"
          @click="openPasskeyPage('unlock')"
        >
          <FingerprintIcon data-icon="inline-start" />
          {{ t("preferences.sync.passkeyUnlock") }}
        </Button>
        <Button
          v-if="!privacy?.waiting?.code"
          type="button"
          variant="outline"
          size="sm"
          data-testid="sync-ask-device"
          :disabled="isBusy"
          @click="askDevice"
        >
          <MonitorSmartphoneIcon data-icon="inline-start" />
          {{ t("preferences.sync.askDevice") }}
        </Button>
        <p
          v-if="privacy?.isRefused"
          role="status"
          class="text-sm text-muted-foreground"
        >
          {{ t("preferences.sync.refused") }}
        </p>
      </div>
    </template>

    <template v-else>
      <FieldDescription>
        {{ t("preferences.sync.privateOn") }}
      </FieldDescription>
      <ItemGroup v-if="privacy?.requests.length" class="gap-2">
        <Item
          v-for="request in privacy.requests"
          :key="request.id"
          variant="outline"
          data-testid="sync-unlock-request"
        >
          <ItemContent>
            <ItemTitle>
              {{ t("preferences.sync.requestTitle", { name: request.name }) }}
            </ItemTitle>
            <ItemDescription class="line-clamp-none">
              {{ t("preferences.sync.requestDescription") }}
            </ItemDescription>
          </ItemContent>
          <ItemFooter>
            <form
              class="flex w-full flex-wrap items-center gap-2"
              @submit.prevent="answer(request.id, codes[request.id] ?? '')"
            >
              <Input
                class="min-w-40 flex-1 font-mono"
                inputmode="numeric"
                autocomplete="off"
                :model-value="codes[request.id] ?? ''"
                :aria-label="t('preferences.sync.requestCode')"
                :placeholder="t('preferences.sync.requestCode')"
                @update:model-value="
                  codes = { ...codes, [request.id]: String($event) }
                "
              />
              <Button
                type="submit"
                :disabled="!codes[request.id]?.trim() || isBusy"
              >
                {{ t("preferences.sync.approve") }}
              </Button>
              <Button
                type="button"
                variant="outline"
                :disabled="isBusy"
                @click="answer(request.id, null)"
              >
                {{ t("preferences.sync.refuse") }}
              </Button>
            </form>
          </ItemFooter>
        </Item>
      </ItemGroup>
      <Field>
        <FieldTitle>{{ t("preferences.sync.locks") }}</FieldTitle>
        <ItemGroup v-if="privacy" class="gap-2">
          <Item
            v-for="lock in privacy.locks"
            :key="lock.id"
            variant="muted"
            size="sm"
            data-testid="sync-lock"
          >
            <ItemMedia variant="icon">
              <component :is="LOCK_ICONS[lock.kind]" />
            </ItemMedia>
            <ItemContent class="min-w-0">
              <ItemTitle>{{ lockName(lock) }}</ItemTitle>
              <ItemDescription>
                {{
                  lock.isThisDevice
                    ? t("preferences.sync.thisDevice")
                    : t("preferences.sync.lockAdded", {
                        time: time(lock.createdAt),
                      })
                }}
              </ItemDescription>
            </ItemContent>
            <ItemActions v-if="lock.kind !== 'recovery' && !lock.isThisDevice">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                data-testid="sync-remove-lock"
                :aria-label="
                  t('preferences.sync.removeLockTitle', { name: lock.name })
                "
                :disabled="isBusy"
                @click="openRemove(lock)"
              >
                <Trash2Icon />
              </Button>
            </ItemActions>
          </Item>
        </ItemGroup>
        <template v-else>
          <Skeleton v-for="row in 2" :key="row" class="h-14 w-full" />
        </template>
      </Field>
      <Field orientation="horizontal">
        <FieldDescription class="min-w-0 flex-1">
          {{ t("preferences.sync.passkeyAddDescription") }}
        </FieldDescription>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="shrink-0"
          data-testid="sync-add-passkey"
          :disabled="isBusy"
          @click="openPasskeyPage('add')"
        >
          <FingerprintIcon data-icon="inline-start" />
          {{ t("preferences.sync.passkeyAdd") }}
        </Button>
      </Field>
    </template>
  </FieldGroup>

  <PrivateModeDialog v-model:open="isWizardOpen" />
  <PrivateModeDialog
    v-if="removing"
    v-model:open="isRemoveDeviceOpen"
    :removing="removing"
    :has-passkeys="privacy?.locks.some(({ kind }) => kind === 'passkey')"
    @done="load"
  />
  <AlertDialog v-model:open="isRemoveOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{
            t("preferences.sync.removeLockTitle", {
              name: removing ? lockName(removing) : "",
            })
          }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("preferences.sync.removeLockDescription") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <AlertDialogAction variant="destructive" @click="remove">
          {{ t("preferences.sync.remove") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

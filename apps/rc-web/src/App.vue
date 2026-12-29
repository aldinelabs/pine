<script setup lang="ts">
import {
  ClipboardPasteIcon,
  CloudIcon,
  LogOutIcon,
  MonitorIcon,
  RefreshCwIcon,
  ScanLineIcon,
  ServerIcon,
  TrashIcon,
} from "@lucide/vue";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import PairingScanner from "@/components/PairingScanner.vue";
import ShellPage from "@/components/ShellPage.vue";
import ShellStatus from "@/components/ShellStatus.vue";
import { extractPairingUrl } from "@/pairingInput";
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
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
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
import type { ListedDevice } from "@/account/devices";
import { CLOUD_URL } from "@/siteLinks";
import type { StoredHost } from "@/store";
import { view } from "@/view";

const { t, locale } = useI18n();
const dateFormat = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
);

/** Kept after the dialog closes: its action closes it before the click runs. */
const forgetting = ref<StoredHost>();
const isForgetOpen = ref(false);

const isSignOutOpen = ref(false);

const mode = ref<"idle" | "scan" | "paste">("idle");
const scanning = computed(() => mode.value === "scan");
const idle = computed(() => mode.value === "idle");

function scanned(url: string): void {
  mode.value = "idle";
  const shown = view.value;
  if (shown.kind === "list") shown.pair(url);
}

const pastedLink = ref("");

function pairWithLink(): void {
  const text = pastedLink.value.trim();
  if (!text) return;
  pastedLink.value = "";
  scanned(extractPairingUrl(text));
}

const current = computed(() => view.value);

const cloudUrl = computed(() =>
  current.value.kind === "list" && current.value.account
    ? CLOUD_URL
    : undefined,
);

const isEmpty = computed(
  () =>
    current.value.kind === "list" &&
    !current.value.loadingRows &&
    !current.value.devices.length,
);

function canOpen({ host, device }: ListedDevice): boolean {
  return Boolean(host || device?.host);
}

function describe(device: ListedDevice): string {
  if (!canOpen(device)) return t("remoteControlOff");
  const { host, isOnline } = device;
  return [
    isOnline === undefined ? "" : t(isOnline ? "online" : "notOnline"),
    host
      ? t("lastConnected", {
          date: dateFormat.value.format(host.lastConnectedAt ?? host.pairedAt),
        })
      : t("notConnectedYet"),
  ]
    .filter(Boolean)
    .join(" · ");
}

function confirmSignOut(): void {
  const shown = view.value;
  if (shown.kind === "list") shown.account?.signOut();
}

function askForget(host: StoredHost): void {
  forgetting.value = host;
  isForgetOpen.value = true;
}

function confirmForget(): void {
  const host = forgetting.value;
  const shown = view.value;
  if (host && shown.kind === "list") void shown.forget(host);
}
</script>

<template>
  <ShellPage v-if="current.kind !== 'pine'">
    <ShellStatus v-if="current.kind === 'status'" :status="current" />
    <EmptyHeader v-else>
      <EmptyTitle>{{
        t(scanning ? "scanCode" : mode === "paste" ? "pasteLink" : "title")
      }}</EmptyTitle>
      <EmptyDescription v-if="idle && isEmpty && !current.problem">
        {{ t(current.account ? "emptyAccountList" : "emptyList") }}
      </EmptyDescription>
    </EmptyHeader>

    <ItemGroup
      v-if="
        current.kind === 'list' &&
        idle &&
        (current.loadingRows || current.devices.length || cloudUrl)
      "
      class="w-full gap-2 text-left"
      :class="{ 'order-last': !current.account }"
      :aria-busy="Boolean(current.loadingRows)"
      data-testid="rc-hosts"
    >
      <!-- As tall as the rows that take its place. -->
      <Item
        v-for="row in current.loadingRows ?? 0"
        :key="`loading-${row}`"
        variant="outline"
        size="sm"
        aria-hidden="true"
        data-testid="rc-loading"
      >
        <ItemMedia variant="icon">
          <Skeleton class="size-4 rounded-md" />
        </ItemMedia>
        <ItemContent class="min-w-0">
          <div class="flex h-[1lh] items-center text-sm leading-snug">
            <Skeleton class="h-3.5 w-32 rounded-md" />
          </div>
          <div class="flex h-5 items-center">
            <Skeleton class="h-3 w-48 max-w-full rounded-md" />
          </div>
        </ItemContent>
        <ItemActions class="h-8" />
      </Item>
      <Item
        v-for="device in current.devices"
        :key="device.id"
        variant="outline"
        size="sm"
        class="relative"
        :class="{ 'opacity-60': !canOpen(device) }"
        data-testid="rc-device"
      >
        <ItemMedia variant="icon">
          <ServerIcon v-if="device.kind === 'server'" />
          <MonitorIcon v-else />
        </ItemMedia>
        <ItemContent class="min-w-0">
          <button
            type="button"
            class="text-left outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            :disabled="!canOpen(device)"
            @click="current.open(device)"
          >
            <ItemTitle class="w-full">
              <span class="truncate">{{ device.name }}</span>
            </ItemTitle>
          </button>
          <ItemDescription class="truncate">
            {{ describe(device) }}
          </ItemDescription>
        </ItemContent>
        <ItemActions class="relative z-10 h-8">
          <Button
            v-if="device.host"
            type="button"
            variant="ghost"
            size="icon-sm"
            :aria-label="t('forget')"
            @click="askForget(device.host)"
          >
            <TrashIcon />
          </Button>
        </ItemActions>
      </Item>
      <Item
        v-if="cloudUrl"
        as-child
        variant="outline"
        size="sm"
        data-testid="rc-cloud"
      >
        <a :href="cloudUrl">
          <ItemMedia variant="icon">
            <CloudIcon />
          </ItemMedia>
          <ItemContent class="min-w-0">
            <ItemTitle>{{ t("cloudTitle") }}</ItemTitle>
            <ItemDescription>{{ t("cloudEntry") }}</ItemDescription>
          </ItemContent>
        </a>
      </Item>
    </ItemGroup>

    <div
      v-if="current.kind === 'list' && idle && current.problem"
      class="flex w-full flex-col items-center gap-2 text-sm"
      role="status"
      data-testid="rc-problem"
    >
      <p class="text-balance text-muted-foreground">
        {{ t(current.problem.message.key) }}
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        @click="current.problem.action.run"
      >
        {{ t(current.problem.action.label) }}
      </Button>
    </div>

    <EmptyContent v-if="current.kind === 'list'" class="w-full">
      <PairingScanner
        v-if="scanning"
        @scanned="scanned"
        @cancel="mode = 'idle'"
      />
      <div v-else-if="idle" class="flex w-full flex-wrap justify-center gap-2">
        <Button
          type="button"
          :variant="isEmpty || !current.account ? 'default' : 'outline'"
          @click="mode = 'scan'"
        >
          <ScanLineIcon data-icon="inline-start" />
          {{ t("scanCode") }}
        </Button>
        <Button type="button" variant="outline" @click="mode = 'paste'">
          <ClipboardPasteIcon data-icon="inline-start" />
          {{ t("pasteLink") }}
        </Button>
      </div>
      <form
        v-else
        class="flex w-full flex-col gap-2"
        @submit.prevent="pairWithLink"
      >
        <Input
          v-model="pastedLink"
          type="text"
          inputmode="url"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          autofocus
          :placeholder="t('pasteLink')"
          :aria-label="t('pasteLink')"
          data-testid="rc-paste-link"
        />
        <Button type="submit" :disabled="!pastedLink.trim()">
          {{ t("pairWithLink") }}
        </Button>
        <Button type="button" variant="ghost" @click="mode = 'idle'">
          {{ t("cancel") }}
        </Button>
      </form>
    </EmptyContent>

    <div
      v-if="current.kind === 'list' && idle && current.account"
      class="flex w-full flex-wrap justify-center gap-2"
    >
      <Button
        v-if="!current.problem"
        type="button"
        variant="ghost"
        size="sm"
        :disabled="Boolean(current.loadingRows)"
        @click="current.account.refresh"
      >
        <RefreshCwIcon data-icon="inline-start" />
        {{ t("refreshDevices") }}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        @click="isSignOutOpen = true"
      >
        <LogOutIcon data-icon="inline-start" />
        {{ t("signOut") }}
      </Button>
    </div>
  </ShellPage>

  <AlertDialog v-model:open="isForgetOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("forgetTitle", { name: forgetting?.name ?? "" }) }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("forgetDescription") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("cancel") }}</AlertDialogCancel>
        <AlertDialogAction variant="destructive" @click="confirmForget">
          {{ t("forget") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>

  <AlertDialog v-model:open="isSignOutOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t("signOutTitle") }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("signOutDescription") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("cancel") }}</AlertDialogCancel>
        <AlertDialogAction @click="confirmSignOut">
          {{ t("signOut") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

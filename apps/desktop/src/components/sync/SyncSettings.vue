<script setup lang="ts">
import { LogInIcon, RefreshCwIcon, UserRoundIcon } from "@lucide/vue";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import PlanNotice from "@/components/octavo/PlanNotice.vue";
import { signInPages } from "@/components/octavo/signInPages";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { usePlanFeature } from "@/composables/usePlanFeature";
import { useSyncFormat } from "@/composables/useSyncFormat";
import { useSyncRequest } from "@/composables/useSyncRequest";
import type { AldineAccountProblem } from "@/shared/aldineAccount";
import { syncedSettingLabel } from "@/shared/syncedSettings";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import CloudUnlock from "./CloudUnlock.vue";
import CloudWorkspaces from "./CloudWorkspaces.vue";
import MoreRoom from "./MoreRoom.vue";
import SyncPrivacySettings from "./SyncPrivacySettings.vue";
import UntrustedKey from "./UntrustedKey.vue";

/** The Sync page of the settings. */
const { t } = useI18n();
const { size, time } = useSyncFormat();
const { isBusy, run } = useSyncRequest();
const sync = useAccountSyncStore();
const account = useAldineAccountStore();
const neededPlan = usePlanFeature("projectSync");
const signInProblem = ref<AldineAccountProblem>();
const isRefreshing = ref(false);
/** Kept after the dialog closes, so its text stays while it fades out. */
const choice = ref<{ labels: string[]; count: number; changedAt: number }>();
const isChoiceOpen = ref(false);
/** Named one by one up to here; the rest is counted. */
const MOST_NAMES = 8;

const isSigningIn = computed(() => account.status?.state === "signing-in");
const usage = computed(() => sync.status?.usage);
const isFull = computed(
  () =>
    sync.indicator.kind === "full" ||
    (usage.value !== undefined && usage.value.bytes >= usage.value.limit),
);

onMounted(() => {
  void account.connect().then(() => account.loadUsage());
  void sync.connect().then(() => {
    if (account.isSignedIn || sync.isCloud) void refresh();
  });
});

async function refresh(): Promise<void> {
  isRefreshing.value = true;
  await sync.refresh().catch(() => undefined);
  isRefreshing.value = false;
}

async function signIn(): Promise<void> {
  signInProblem.value = undefined;
  try {
    const problem = await account.signIn({ pages: signInPages(t) });
    if (problem !== "cancelled") signInProblem.value = problem;
  } catch (error) {
    signInProblem.value = "failed";
    console.error("[Pine] aldine-account", error);
  }
}

/** Where the switch was put, while that is being done. */
const wanted = ref<boolean>();
async function setSettings(
  enabled: boolean,
  keep?: "account" | "device",
): Promise<void> {
  wanted.value = enabled;
  const result = await run((api) =>
    api.setSettings({ enabled, ...(keep ? { keep } : {}) }),
  );
  if (result && !result.choice && sync.status)
    sync.status = { ...sync.status, settingsEnabled: enabled };
  wanted.value = undefined;
  if (!result?.choice) return;
  const { differing, accountChangedAt } = result.choice;
  const labels = new Set(
    differing.flatMap((id) => {
      const label = syncedSettingLabel(id);
      return label ? [t(label)] : [];
    }),
  );
  choice.value = {
    labels: [...labels],
    count: differing.length,
    changedAt: accountChangedAt,
  };
  isChoiceOpen.value = true;
}

watch(
  () => sync.wantsSettingsChoice && sync.status !== null,
  (isWanted) => {
    if (!isWanted) return;
    sync.wantsSettingsChoice = false;
    void setSettings(true);
  },
  { immediate: true },
);

function choose(keep: "account" | "device"): void {
  isChoiceOpen.value = false;
  void setSettings(true, keep);
}
</script>

<template>
  <FieldGroup data-testid="sync-settings">
    <Item
      v-if="!account.isSignedIn && !sync.isCloud"
      variant="outline"
      role="status"
    >
      <ItemMedia variant="icon"><UserRoundIcon /></ItemMedia>
      <ItemContent class="min-w-56">
        <ItemTitle>{{ t("preferences.sync.signInTitle") }}</ItemTitle>
        <ItemDescription class="line-clamp-none">
          {{
            isSigningIn
              ? t("preferences.aldineAccount.signingIn")
              : t("preferences.sync.signInDescription")
          }}
        </ItemDescription>
        <p v-if="signInProblem" role="alert" class="text-sm text-destructive">
          {{ t(`preferences.aldineAccount.problem.${signInProblem}`) }}
        </p>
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
        <Button
          v-else
          type="button"
          size="sm"
          data-testid="sync-sign-in"
          @click="signIn"
        >
          <LogInIcon data-icon="inline-start" />
          {{ t("preferences.aldineAccount.signIn") }}
        </Button>
      </ItemActions>
    </Item>

    <UntrustedKey
      v-else-if="sync.status?.untrustedKey"
      :reason="sync.status.untrustedKey"
    />

    <template v-else>
      <Field v-if="sync.hasSettings" orientation="horizontal">
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <FieldTitle id="pine-settings-sync">
            {{ t("preferences.sync.settings") }}
          </FieldTitle>
          <FieldDescription id="pine-settings-sync-description">
            {{ t("preferences.sync.settingsDescription") }}
          </FieldDescription>
          <FieldDescription v-if="sync.status?.settingsSyncedAt">
            {{
              t("preferences.sync.lastSynced", {
                time: time(sync.status.settingsSyncedAt),
              })
            }}
          </FieldDescription>
        </div>
        <!-- Its place is kept, so the text beside it does not move. -->
        <span class="flex size-4 shrink-0 items-center justify-center">
          <Spinner
            v-if="isBusy"
            data-testid="settings-sync-busy"
            :aria-label="t('sync.indicator.syncing')"
          />
        </span>
        <Switch
          data-testid="settings-sync-toggle"
          :model-value="wanted ?? sync.status?.settingsEnabled ?? false"
          :disabled="isBusy || sync.status?.isLocked"
          aria-labelledby="pine-settings-sync"
          aria-describedby="pine-settings-sync-description"
          @update:model-value="(on: boolean) => void setSettings(on)"
        />
      </Field>

      <FieldSet v-if="sync.hasProjects">
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.sync.cloud") }}
        </FieldLegend>
        <FieldGroup>
          <FieldDescription>
            {{
              sync.isCloud
                ? t("sync.cloud.projects")
                : t("preferences.sync.cloudDescription")
            }}
          </FieldDescription>
          <!-- What is in the cloud can still be read and removed below. -->
          <PlanNotice
            v-if="neededPlan"
            :title="t('sync.project.planTitle')"
            :needed="neededPlan"
          />
          <CloudWorkspaces v-if="!sync.status?.isLocked" />
          <!-- A plan without room for projects has nothing to measure. -->
          <Field v-if="usage && usage.limit > 0">
            <div class="flex items-center justify-between gap-3">
              <FieldTitle>{{ t("preferences.sync.usage") }}</FieldTitle>
              <span class="text-sm text-muted-foreground tabular-nums">
                {{
                  t("preferences.sync.usageAmount", {
                    used: size(usage.bytes),
                    limit: size(usage.limit),
                  })
                }}
              </span>
            </div>
            <Progress
              :model-value="
                usage.limit
                  ? Math.min(100, (usage.bytes / usage.limit) * 100)
                  : 0
              "
            />
          </Field>
          <MoreRoom v-if="isFull" />
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="self-start"
            data-testid="sync-now"
            :disabled="isRefreshing"
            @click="refresh"
          >
            <Spinner v-if="isRefreshing" data-icon="inline-start" />
            <RefreshCwIcon v-else data-icon="inline-start" />
            {{ t("preferences.sync.syncNow") }}
          </Button>
        </FieldGroup>
      </FieldSet>

      <FieldSet>
        <FieldLegend variant="label" class="text-xs text-muted-foreground">
          {{ t("preferences.sync.private") }}
        </FieldLegend>
        <SyncPrivacySettings />
        <CloudUnlock v-if="sync.hasProjects" />
      </FieldSet>
    </template>
  </FieldGroup>

  <Dialog v-model:open="isChoiceOpen">
    <DialogContent class="sm:max-w-md" data-testid="settings-sync-choice">
      <DialogHeader>
        <DialogTitle>{{ t("preferences.sync.choiceTitle") }}</DialogTitle>
        <DialogDescription>
          {{
            t("preferences.sync.choiceDescription", { count: choice?.count })
          }}
        </DialogDescription>
      </DialogHeader>
      <div v-if="choice" class="flex flex-col gap-3 text-sm">
        <ul
          class="list-disc rounded-2xl bg-muted/50 py-3 ps-9 pe-4 marker:text-muted-foreground"
        >
          <li v-for="label in choice.labels.slice(0, MOST_NAMES)" :key="label">
            {{ label }}
          </li>
          <li v-if="choice.labels.length > MOST_NAMES">
            {{
              t("sync.project.more", {
                count: choice.labels.length - MOST_NAMES,
              })
            }}
          </li>
        </ul>
        <p class="text-muted-foreground">
          {{
            t("preferences.sync.choiceChanged", {
              time: time(choice.changedAt),
            })
          }}
        </p>
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          data-testid="settings-sync-device"
          @click="choose('device')"
        >
          {{ t("preferences.sync.useDevice") }}
        </Button>
        <Button
          type="button"
          data-testid="settings-sync-account"
          @click="choose('account')"
        >
          {{ t("preferences.sync.useAccount") }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

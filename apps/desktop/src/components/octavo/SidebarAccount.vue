<script setup lang="ts">
import { UserRoundIcon } from "@lucide/vue";
import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import { signInPages } from "@/components/octavo/signInPages";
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
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import UserAvatar from "@/components/users/UserAvatar.vue";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { isDesktopClient } from "@/lib/clientRuntime";
import type { AldineAccountProblem } from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/**
 * The sidebar footer's Aldine Account with its Octavo plan and usage, which
 * opens Settings › Octavo. Signed out, it asks whether to sign in, which
 * happens in the browser of Pine's own computer.
 */
const emit = defineEmits<{ openOctavo: [] }>();

const RELOAD_MS = 5 * 60_000;
const { t } = useI18n();
const store = useAldineAccountStore();
const { formatPercent } = useOctavoAllowanceFormat();
const isDesktop = isDesktopClient();
const isAsking = ref(false);

const isSigningIn = computed(() => store.status?.state === "signing-in");
const name = computed(
  () =>
    store.status?.name ??
    store.status?.email ??
    t("preferences.aldineAccount.name"),
);

const visibility = useDocumentVisibility();
const reload = useIntervalFn(() => void store.loadUsage(), RELOAD_MS, {
  immediate: false,
});
watch(
  () => store.isSignedIn && visibility.value === "visible",
  (follows) => {
    if (!follows) return reload.pause();
    void store.loadUsage();
    reload.resume();
  },
  { immediate: true },
);

/** The plan and the share used of the allowance nearest to its end. */
const octavo = computed(() => {
  const { usage } = store;
  if (!usage) return undefined;
  const plan =
    usage.plan === "other"
      ? "Octavo"
      : `Octavo ${t(`preferences.aldineAccount.${usage.plan}`)}`;
  if (usage.closed) return { plan };
  const percent = Math.max(
    ...usage.windows.map(({ usedPercent }) => usedPercent),
  );
  return {
    plan,
    percent,
    paysWithCredits: percent >= 100 && (usage.credits ?? 0) > 0,
  };
});

function open(): void {
  // Signing in can be cancelled there.
  if (store.isSignedIn || (isSigningIn.value && isDesktop)) emit("openOctavo");
  else isAsking.value = true;
}

async function confirm(): Promise<void> {
  let problem: AldineAccountProblem | undefined;
  try {
    problem = await store.signIn({ pages: signInPages(t) });
  } catch (error) {
    problem = "failed";
    console.error("[Pine] aldine-account", error);
  }
  if (problem && problem !== "cancelled")
    toast.error(t(`preferences.aldineAccount.problem.${problem}`), {
      id: "aldine-account-sign-in",
    });
}
</script>

<template>
  <SidebarMenu data-slot="sidebar-account">
    <SidebarMenuItem>
      <SidebarMenuButton
        size="lg"
        class="h-12"
        data-testid="sidebar-account"
        aria-haspopup="dialog"
        @click="open"
      >
        <template v-if="store.isSignedIn">
          <UserAvatar :name="name" :avatar="null" color="green" size="sm" />
          <span class="flex min-w-0 flex-1 flex-col gap-1">
            <span class="flex items-baseline gap-2 leading-5">
              <span class="min-w-0 truncate font-medium" :title="name">{{
                name
              }}</span>
              <span
                v-if="octavo"
                data-testid="sidebar-account-plan"
                class="text-muted-foreground ms-auto shrink-0 text-xs"
                >{{ octavo.plan }}</span
              >
            </span>
            <span
              v-if="octavo?.percent !== undefined"
              data-testid="sidebar-account-usage"
              class="text-muted-foreground flex h-3 items-center gap-2 text-xs leading-none"
            >
              <template v-if="octavo.paysWithCredits">
                {{ t("preferences.aldineAccount.creditsShort") }}
              </template>
              <template v-else>
                <OctavoUsageBar
                  :label="octavo.plan"
                  :spent="octavo.percent"
                  :limit="100"
                  class="h-1 min-w-0 flex-1 [--usage-bar-track:color-mix(in_oklab,var(--foreground)_12%,transparent)]"
                />
                <span
                  class="shrink-0 tabular-nums"
                  :class="octavo.percent >= 100 && 'text-destructive'"
                  :title="
                    t('preferences.aldineAccount.usedShort', {
                      percent: formatPercent(octavo.percent),
                    })
                  "
                  >{{ formatPercent(octavo.percent) }}</span
                >
              </template>
            </span>
            <Skeleton
              v-else-if="!octavo && !store.usageProblem"
              class="my-1 h-1 w-full"
            />
          </span>
        </template>
        <template v-else>
          <span
            class="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-full"
            aria-hidden="true"
          >
            <Spinner v-if="isSigningIn" />
            <UserRoundIcon v-else />
          </span>
          <span class="min-w-0 flex-1 truncate">
            {{
              t(
                isSigningIn
                  ? "preferences.aldineAccount.signingInShort"
                  : "preferences.aldineAccount.notSignedIn",
              )
            }}
          </span>
        </template>
      </SidebarMenuButton>
    </SidebarMenuItem>
  </SidebarMenu>

  <AlertDialog v-model:open="isAsking">
    <AlertDialogContent data-testid="sidebar-account-sign-in">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{
            t(
              isDesktop
                ? "preferences.aldineAccount.signInQuestion"
                : "preferences.aldineAccount.notSignedIn",
            )
          }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            t(
              isDesktop
                ? "preferences.aldineAccount.signInQuestionDescription"
                : "preferences.aldineAccount.signInOnComputer",
            )
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <template v-if="isDesktop">
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
          <AlertDialogAction
            data-testid="sidebar-account-confirm"
            @click="confirm"
          >
            {{ t("preferences.aldineAccount.signIn") }}
          </AlertDialogAction>
        </template>
        <AlertDialogCancel v-else>{{
          t("help.hintDismiss")
        }}</AlertDialogCancel>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

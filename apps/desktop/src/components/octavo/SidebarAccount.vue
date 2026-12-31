<script setup lang="ts">
import {
  CoinsIcon,
  GaugeIcon,
  KeyRoundIcon,
  MonitorSmartphoneIcon,
  UserRoundIcon,
} from "@lucide/vue";
import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import AccountDevicesDialog from "@/components/devices/AccountDevicesDialog.vue";
import OctavoUsageCard from "@/components/octavo/OctavoUsageCard.vue";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import UsageRing from "@/components/UsageRing.vue";
import UserAvatar from "@/components/users/UserAvatar.vue";
import { useAldineSignIn } from "@/composables/useAldineSignIn";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { isDesktopClient } from "@/lib/clientRuntime";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useAccountFlagsStore } from "@/stores/accountFlags";

/**
 * The sidebar footer's Aldine Account with its Octavo plan and usage. Signed
 * in, it opens Settings › Octavo; with the cloud features its menu does, or
 * opens the account's devices, which a browser cannot. Signed out, it asks
 * whether to sign in, which happens in the browser of Pine's own computer.
 */
const emit = defineEmits<{ openOctavo: [] }>();

const RELOAD_MS = 5 * 60_000;
/** How much of the allowance is used when the row turns yellow, and red. */
const LOW_PERCENT = 75;
const NEARLY_OUT_PERCENT = 90;
const { locale, t } = useI18n();
const store = useAldineAccountStore();
const { formatPercent } = useOctavoAllowanceFormat();
const { planName } = useOctavoContent();
const isDesktop = isDesktopClient();
const isAsking = ref(false);
const signIn = useAldineSignIn();
const isMenuOpen = ref(false);
const isDevicesOpen = ref(false);
const accountFlags = useAccountFlagsStore();
void accountFlags.connect();
const hasMenu = computed(
  () => isDesktop && store.isSignedIn && accountFlags.hasCloud,
);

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

/**
 * The plan and the share used of the allowance nearest to its end, and the
 * credits left once they are what pays.
 */
const octavo = computed(() => {
  const { usage } = store;
  if (!usage) return undefined;
  const plan = planName(usage.plan) ?? "Octavo";
  if (usage.closed) return { plan };
  const percent = Math.max(
    ...usage.windows.map(({ usedPercent }) => usedPercent),
  );
  const credits =
    percent >= 100 && usage.credits
      ? new Intl.NumberFormat(locale.value).format(usage.credits)
      : undefined;
  return {
    plan,
    percent,
    credits,
    // Credits go on paying, so nothing stops for someone who has some.
    tone:
      percent >= NEARLY_OUT_PERCENT && !(usage.credits ?? 0)
        ? "text-destructive"
        : percent >= LOW_PERCENT
          ? "text-warning"
          : undefined,
    use: credits
      ? t("preferences.aldineAccount.creditsShort")
      : t("preferences.aldineAccount.usedShort", {
          percent: formatPercent(percent),
        }),
  };
});

function open(): void {
  if (hasMenu.value) return;
  // Signing in can be cancelled there.
  if (store.isSignedIn || (isSigningIn.value && isDesktop)) emit("openOctavo");
  else isAsking.value = true;
}
</script>

<template>
  <SidebarMenu data-slot="sidebar-account">
    <SidebarMenuItem>
      <!-- Focus also comes back here when the settings close. -->
      <DropdownMenu
        :open="isMenuOpen"
        @update:open="(open) => (isMenuOpen = open && hasMenu)"
      >
        <Tooltip
          :delay-duration="300"
          :disabled="isMenuOpen"
          ignore-non-keyboard-focus
        >
          <TooltipTrigger as-child>
            <DropdownMenuTrigger as-child>
              <!-- The thin ring looks further from the side than the avatar, so it is nearer. -->
              <SidebarMenuButton
                class="ps-2 pe-1.5"
                data-testid="sidebar-account"
                :aria-haspopup="hasMenu ? 'menu' : 'dialog'"
                @click="open"
              >
                <template v-if="store.isSignedIn">
                  <UserAvatar
                    :name="name"
                    :avatar="null"
                    :picture="store.status?.picture"
                    color="green"
                    size="xs"
                  />
                  <span class="min-w-0 flex-1 truncate">{{ name }}</span>
                  <span
                    v-if="octavo"
                    data-testid="sidebar-account-octavo"
                    class="flex shrink-0 items-center transition-colors duration-500"
                    :class="[
                      octavo.tone ?? 'text-muted-foreground',
                      octavo.credits ? 'me-1.5 gap-1.5' : 'gap-2',
                    ]"
                  >
                    <template v-if="octavo.credits">
                      <CoinsIcon aria-hidden="true" />
                      <span class="tabular-nums">{{ octavo.credits }}</span>
                    </template>
                    <template v-else>
                      {{ octavo.plan }}
                      <UsageRing
                        v-if="octavo.percent !== undefined"
                        :percent="octavo.percent"
                      />
                    </template>
                    <span v-if="octavo.use" class="sr-only">
                      {{ octavo.use }}
                    </span>
                  </span>
                  <Skeleton v-else-if="!store.usageProblem" class="h-5 w-15" />
                </template>
                <template v-else>
                  <span
                    class="bg-muted text-muted-foreground flex size-5 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5"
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
                  <!-- Signed out, Pine runs on the person's own keys. -->
                  <span
                    v-if="!isSigningIn"
                    data-testid="sidebar-account-byok"
                    class="me-1.5 flex shrink-0 items-center gap-1.5 text-muted-foreground"
                  >
                    <KeyRoundIcon aria-hidden="true" />
                    BYOK
                  </span>
                </template>
              </SidebarMenuButton>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent
            v-if="octavo?.percent !== undefined && store.usage"
            side="top"
            :side-offset="4"
            :aria-label="octavo.use"
            class="block w-(--reka-tooltip-trigger-width) max-w-none py-2.5 [--usage-bar-track:color-mix(in_oklch,var(--background)_22%,var(--foreground))]"
          >
            <OctavoUsageCard :usage="store.usage" />
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent side="top" align="start" class="w-56">
          <DropdownMenuItem
            data-testid="sidebar-account-usage"
            @select="emit('openOctavo')"
          >
            <GaugeIcon />
            {{ t("deviceLinks.menu.usage") }}
          </DropdownMenuItem>
          <DropdownMenuItem
            data-testid="sidebar-account-devices"
            @select="isDevicesOpen = true"
          >
            <MonitorSmartphoneIcon />
            {{ t("deviceLinks.menu.devices") }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  </SidebarMenu>

  <AccountDevicesDialog v-if="hasMenu" v-model:open="isDevicesOpen" />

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
            @click="signIn"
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

<script setup lang="ts">
import { CopyIcon, ExternalLinkIcon, LinkIcon } from "@lucide/vue";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import type {
  AldineAccountProblem,
  OctavoReferralReward,
  OctavoReferralRules,
  OctavoReferrals,
} from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/**
 * Inviting friends: the link, and what came of it. The rules and their numbers
 * are Octavo's own sentences. A friend is a number, as Octavo tells no more,
 * and a state or reason newer than Pine is left without words.
 */
const props = defineProps<{
  rules: OctavoReferralRules;
  referrals: OctavoReferrals;
}>();

const FRIEND_STATES = [
  "joined",
  "expired",
  "trial",
  "missed",
  "used",
  "paid",
  "done",
  "refunded",
  "review",
] as const;
const REASONS = ["no_place", "paused", "declined", "refunded"] as const;
const STEPS = ["used", "paid"] as const;
/** The newest friends, before all are asked for. */
const FIRST_SHOWN = 5;

const { locale, t } = useI18n();
const store = useAldineAccountStore();
const problem = ref<AldineAccountProblem | null>(null);
const isCreating = ref(false);
const showsAll = ref(false);

const known = <Value extends string>(
  values: readonly Value[],
  value: string | undefined,
): Value | undefined => values.find((each) => each === value);
const formatCount = (count: number) =>
  new Intl.NumberFormat(locale.value).format(count);
const formatDate = (time: string, timeZone?: string) =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: "medium",
    timeZone,
  }).format(new Date(time));

const conditions = computed(() => {
  const { used, paid, credits, limit, review } = props.rules.notes;
  return [used, paid, credits, limit, review].filter((note) => note !== null);
});
const link = computed(() => props.referrals.link);
/** No new invitations are accepted from anyone, perhaps only for now; what was begun goes on. */
const isStopped = computed(() => !props.referrals.open || !props.rules.open);
/** Somebody whose link was turned off has nothing to hurry for. */
const isLimited = computed(
  () =>
    !isStopped.value &&
    (props.referrals.canInvite || link.value?.works === true),
);

const figures = computed(() => {
  const { credits, places } = props.referrals;
  return [
    {
      id: "given",
      label: t("preferences.aldineAccount.referrals.given"),
      value: formatCount(credits.given),
    },
    {
      id: "pending",
      label: t("preferences.aldineAccount.referrals.pending"),
      value: formatCount(credits.pending),
    },
    ...(places
      ? [
          {
            id: "places",
            label: t("preferences.aldineAccount.referrals.places"),
            value: `${formatCount(places.left)} / ${formatCount(places.total)}`,
            notes: [
              ...(places.left === 0 && link.value?.works
                ? [t("preferences.aldineAccount.referrals.noPlaces")]
                : []),
              // With none used, none come back. Octavo's months are of UTC.
              ...(places.resetsAt && places.left < places.total
                ? [
                    t("preferences.aldineAccount.referrals.placesReset", {
                      date: formatDate(places.resetsAt, "UTC"),
                    }),
                  ]
                : []),
            ],
          },
        ]
      : []),
  ];
});

function rewardText(reward: OctavoReferralReward): string | undefined {
  const text = (key: string, values: Record<string, string> = {}) =>
    t(`preferences.aldineAccount.referrals.reward.${key}`, {
      credits: t("preferences.aldineAccount.creditPack", {
        count: formatCount(reward.credits),
      }),
      ...values,
    });
  switch (reward.state) {
    case "granted":
      return reward.expiresAt
        ? text("granted", { date: formatDate(reward.expiresAt) })
        : text("grantedNoDate");
    case "pending":
      return reward.at
        ? text("pending", { date: formatDate(reward.at) })
        : text("pendingNoDate");
    case "review":
      return text("review");
    case "none": {
      const reason = known(REASONS, reward.reason);
      return reason ? text(`none.${reason}`) : undefined;
    }
    default:
      return undefined;
  }
}

const friends = computed(() => {
  const newestFirst = [...props.referrals.friends].reverse();
  return (showsAll.value ? newestFirst : newestFirst.slice(0, FIRST_SHOWN)).map(
    ({ number, state, joinedAt, rewards }) => {
      const stateKey = known(FRIEND_STATES, state);
      return {
        number,
        name: t("preferences.aldineAccount.referrals.friend", {
          number: formatCount(number),
        }),
        joined: joinedAt && formatDate(joinedAt),
        state:
          stateKey &&
          t(`preferences.aldineAccount.referrals.state.${stateKey}`),
        rewards: rewards.flatMap((reward) => {
          const text = rewardText(reward);
          const step = known(STEPS, reward.for);
          return text
            ? [
                {
                  text,
                  step:
                    step &&
                    t(`preferences.aldineAccount.referrals.step.${step}`),
                },
              ]
            : [];
        }),
      };
    },
  );
});

async function createLink(): Promise<void> {
  if (isCreating.value) return;
  problem.value = null;
  isCreating.value = true;
  problem.value = (await store.createReferralLink()) ?? null;
  isCreating.value = false;
  // It may have been stopped since this was read.
  if (problem.value === "referrals-closed") void store.loadReferrals();
}

function openRules(): void {
  if (props.rules.rulesUrl)
    void window.pine.openExternalUrl(props.rules.rulesUrl);
}

async function copyLink(): Promise<void> {
  if (!link.value) return;
  await navigator.clipboard.writeText(link.value.url);
  toast.success(t("preferences.aldineAccount.referrals.copied"));
}
</script>

<template>
  <FieldSet data-testid="octavo-referrals">
    <FieldLegend
      variant="label"
      class="flex items-center gap-2 text-xs text-muted-foreground"
    >
      {{ t("preferences.aldineAccount.referrals.title") }}
      <Badge
        v-if="isLimited"
        data-testid="octavo-referrals-limited"
        variant="outline"
      >
        {{ t("preferences.aldineAccount.referrals.limited") }}
      </Badge>
    </FieldLegend>

    <div
      v-if="rules.notes.friend || conditions.length > 0 || rules.rulesUrl"
      data-testid="octavo-referrals-rules"
      class="flex flex-col gap-2 text-sm"
    >
      <p v-if="rules.notes.friend">{{ rules.notes.friend }}</p>
      <ul
        v-if="conditions.length > 0"
        class="flex list-disc flex-col gap-1 ps-4 text-muted-foreground"
      >
        <li v-for="note in conditions" :key="note">{{ note }}</li>
      </ul>
      <Button
        v-if="rules.rulesUrl"
        data-testid="octavo-referrals-full-rules"
        variant="link"
        size="sm"
        class="self-start px-0"
        @click="openRules"
      >
        {{ t("preferences.aldineAccount.referrals.fullRules") }}
        <ExternalLinkIcon data-icon="inline-end" />
      </Button>
    </div>

    <FieldDescription v-if="isStopped" data-testid="octavo-referrals-stopped">
      {{ t("preferences.aldineAccount.referrals.stopped") }}
    </FieldDescription>
    <template v-else-if="link">
      <InputGroup v-if="link.works">
        <InputGroupInput
          data-testid="octavo-referrals-link"
          :model-value="link.url"
          :aria-label="t('preferences.aldineAccount.referrals.link')"
          readonly
          spellcheck="false"
          class="font-mono text-xs text-ellipsis"
          @focus="($event.target as HTMLInputElement).select()"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="button"
            size="xs"
            data-testid="octavo-referrals-copy"
            @click="copyLink"
          >
            <CopyIcon data-icon="inline-start" />
            {{ t("preferences.aldineAccount.referrals.copy") }}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <FieldDescription v-else data-testid="octavo-referrals-link-off">
        <span class="block font-mono text-xs break-all">{{ link.url }}</span>
        {{ t("preferences.aldineAccount.referrals.linkOff") }}
      </FieldDescription>
    </template>
    <div v-else-if="referrals.canInvite">
      <Button
        data-testid="octavo-referrals-create"
        variant="outline"
        size="sm"
        :disabled="isCreating"
        @click="createLink"
      >
        <Spinner v-if="isCreating" data-icon="inline-start" />
        <LinkIcon v-else data-icon="inline-start" />
        {{ t("preferences.aldineAccount.referrals.create") }}
      </Button>
    </div>
    <p
      v-if="problem"
      data-testid="octavo-referrals-problem"
      role="alert"
      class="text-sm text-destructive"
    >
      {{ t(`preferences.aldineAccount.problem.${problem}`) }}
    </p>

    <dl class="flex flex-col gap-2 text-sm">
      <div
        v-for="figure in figures"
        :key="figure.id"
        :data-testid="`octavo-referrals-${figure.id}`"
      >
        <div class="flex items-baseline justify-between gap-4">
          <dt>{{ figure.label }}</dt>
          <dd class="shrink-0 font-medium tabular-nums">{{ figure.value }}</dd>
        </div>
        <dd
          v-for="note in figure.notes"
          :key="note"
          class="text-muted-foreground"
        >
          {{ note }}
        </dd>
      </div>
    </dl>
    <FieldDescription
      v-if="referrals.isPaused && rules.notes.pause"
      data-testid="octavo-referrals-paused"
    >
      {{ rules.notes.pause }}
    </FieldDescription>

    <template v-if="friends.length > 0">
      <ItemGroup class="gap-2">
        <Item
          v-for="friend in friends"
          :key="friend.number"
          variant="outline"
          size="sm"
          role="listitem"
          :data-testid="`octavo-friend-${friend.number}`"
        >
          <ItemContent>
            <ItemTitle class="w-full flex-wrap justify-between gap-y-0">
              {{ friend.name }}
              <span
                v-if="friend.joined"
                class="font-normal text-muted-foreground tabular-nums"
              >
                {{ friend.joined }}
              </span>
            </ItemTitle>
            <ItemDescription v-if="friend.state" class="line-clamp-none">
              {{ friend.state }}
            </ItemDescription>
            <ItemDescription
              v-for="(reward, index) in friend.rewards"
              :key="index"
              class="line-clamp-none tabular-nums"
            >
              <template v-if="reward.step">{{ reward.step }} · </template>
              {{ reward.text }}
            </ItemDescription>
          </ItemContent>
        </Item>
      </ItemGroup>
      <div v-if="!showsAll && referrals.friends.length > friends.length">
        <Button
          data-testid="octavo-referrals-show-all"
          variant="ghost"
          size="sm"
          @click="showsAll = true"
        >
          {{
            t("preferences.aldineAccount.referrals.showAll", {
              count: formatCount(referrals.friends.length),
            })
          }}
        </Button>
      </div>
      <FieldDescription data-testid="octavo-referrals-privacy">
        {{ t("preferences.aldineAccount.referrals.privacy") }}
      </FieldDescription>
    </template>
  </FieldSet>
</template>

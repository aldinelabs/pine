<script setup lang="ts">
import { ArrowRightLeftIcon, CloudIcon, LockIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import {
  environmentIcon,
  type useEnvironments,
} from "@/composables/useEnvironments";
import CloudUnlockItem from "./CloudUnlockItem.vue";

/**
 * The upper part of the composer's menu: where a draft will work, or where
 * the conversation is and where it can move.
 */
const props = defineProps<{
  environments: ReturnType<typeof useEnvironments>;
  isDraft: boolean;
  /** The approval modes follow in the same menu. */
  hasApprovalModes?: boolean;
}>();

const { t } = useI18n();
const {
  applyFix,
  blocker,
  blockerText,
  choose,
  current,
  detailOf,
  environments: all,
  fix,
  isCurrent,
  isDraftHeld,
  isFixing,
  lockedCloud,
  nameOf,
  others,
  refresh,
  viewPlans,
} = props.environments;

/** A conversation shows only where it is; the others are in Move to. */
const listed = computed(() =>
  props.isDraft ? all.value : current.value ? [current.value] : [],
);

function chooseById(id: unknown): void {
  const environment = all.value.find((item) => item.id === id);
  if (environment) choose(environment);
}

const isLocked = (list: typeof all.value): boolean =>
  list.some(({ problem }) => problem === "locked");

/** The menu stays open for what changes the reason it shows. */
function runFix(event: Event): void {
  if (fix.value === "sync" || fix.value === "stop") event.preventDefault();
  void applyFix();
}
</script>

<template>
  <DropdownMenuLabel>{{ t("environments.title") }}</DropdownMenuLabel>
  <DropdownMenuRadioGroup
    :model-value="current?.id"
    data-slot="environment-list"
    @update:model-value="chooseById"
  >
    <DropdownMenuRadioItem
      v-for="environment in listed"
      :key="environment.id"
      :value="environment.id"
      :disabled="
        !!environment.problem || (isDraftHeld && !isCurrent(environment))
      "
      :data-environment="environment.id"
    >
      <component :is="environmentIcon(environment)" />
      <span class="flex min-w-0 flex-col gap-0.5">
        <span class="truncate">{{ nameOf(environment) }}</span>
        <span
          class="truncate text-xs font-normal text-muted-foreground"
          data-slot="environment-detail"
        >
          {{ detailOf(environment) }}
        </span>
      </span>
    </DropdownMenuRadioItem>
  </DropdownMenuRadioGroup>
  <DropdownMenuItem
    v-if="isDraft && lockedCloud"
    data-slot="environment-locked-cloud"
    @select="viewPlans(lockedCloud.plan)"
  >
    <CloudIcon />
    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="truncate">{{ t("environments.cloud") }}</span>
      <span class="text-xs font-normal whitespace-normal text-muted-foreground">
        {{ lockedCloud.notice }}
      </span>
    </span>
    <LockIcon />
  </DropdownMenuItem>
  <CloudUnlockItem v-if="isDraft && isLocked(listed)" @unlocked="refresh()" />

  <p
    v-if="isDraftHeld"
    data-slot="environment-draft-held"
    class="px-3 py-1.5 text-xs text-muted-foreground"
  >
    {{ t("environments.draftHeld") }}
  </p>

  <template v-if="!isDraft">
    <!-- The reason takes the place of the description and the step that
         clears it stands beside it, so finding it out moves nothing. -->
    <DropdownMenuItem
      v-if="blocker"
      data-slot="environment-blocker"
      :disabled="!fix"
      @select="runFix"
    >
      <ArrowRightLeftIcon />
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span>{{ t("environments.moveTo") }}</span>
        <span
          class="text-xs font-normal whitespace-normal text-muted-foreground"
        >
          {{ blockerText }}
        </span>
      </span>
      <span
        v-if="fix"
        data-slot="environment-fix"
        class="flex shrink-0 items-center gap-1.5 text-xs text-primary"
      >
        <Spinner v-if="isFixing" class="size-3.5" />
        {{ t(`environments.fixes.${fix}`) }}
      </span>
    </DropdownMenuItem>
    <DropdownMenuSub v-else>
      <DropdownMenuSubTrigger class="gap-2.5" data-slot="environment-move">
        <ArrowRightLeftIcon />
        <span class="flex min-w-0 flex-col gap-0.5">
          <span>{{ t("environments.moveTo") }}</span>
          <span
            class="text-xs font-normal whitespace-normal text-muted-foreground"
          >
            {{ t("environments.moveDescription") }}
          </span>
        </span>
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent
          class="w-60 max-w-[calc(100vw-1rem)]"
          :collision-padding="8"
        >
          <DropdownMenuItem
            v-for="environment in others"
            :key="environment.id"
            :disabled="!!environment.problem"
            :data-environment="environment.id"
            @select="choose(environment)"
          >
            <component :is="environmentIcon(environment)" />
            <span class="flex min-w-0 flex-col gap-0.5">
              <span class="truncate">{{ nameOf(environment) }}</span>
              <span
                class="text-xs font-normal whitespace-normal text-muted-foreground"
              >
                {{ detailOf(environment) }}
              </span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            v-if="lockedCloud"
            data-slot="environment-locked-cloud"
            @select="viewPlans(lockedCloud.plan)"
          >
            <CloudIcon />
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="truncate">{{ t("environments.cloud") }}</span>
              <span
                class="text-xs font-normal whitespace-normal text-muted-foreground"
              >
                {{ lockedCloud.notice }}
              </span>
            </span>
            <LockIcon />
          </DropdownMenuItem>
          <CloudUnlockItem v-if="isLocked(others)" @unlocked="refresh()" />
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  </template>
  <template v-if="hasApprovalModes">
    <DropdownMenuSeparator />
    <DropdownMenuLabel>{{ t("environments.approvalMode") }}</DropdownMenuLabel>
  </template>
</template>

<script setup lang="ts">
import { BotIcon, FileDiffIcon } from "@lucide/vue";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { agentLocale } from "@/app/i18n";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { useSyncPaths } from "@/composables/useSyncPaths";
import { useSyncRequest } from "@/composables/useSyncRequest";
import type { SyncConflict } from "@/shared/accountSync";

/** The files of a project that changed on two devices, and ways to settle each. */
const props = defineProps<{ projectId: string; conflicts: SyncConflict[] }>();
const emit = defineEmits<{ changed: [] }>();
const { t, locale } = useI18n();
const { isBusy, run } = useSyncRequest();
const { displayPath } = useSyncPaths(() => props.projectId);
/** Handed to the agent here; they go once it is done. */
const merging = ref(new Set<string>());

const reason = (conflict: SyncConflict) =>
  t(
    `sync.conflict.${
      conflict.kind === "deleted-here"
        ? "deletedHere"
        : conflict.kind === "deleted-there"
          ? "deletedThere"
          : "both"
    }`,
    { device: conflict.otherDevice ?? t("sync.conflict.otherDevice") },
  );

/** A deletion has two outcomes; "this" and "other" say whose wins. */
const choices = (
  conflict: SyncConflict,
): Array<{ keep: "this" | "other" | "both"; label: string }> => {
  if (conflict.kind === "both-changed")
    return [
      { keep: "this", label: t("sync.conflict.keepThis") },
      { keep: "other", label: t("sync.conflict.keepOther") },
      { keep: "both", label: t("sync.conflict.keepBoth") },
    ];
  const isHere = conflict.kind === "deleted-here";
  return [
    { keep: isHere ? "other" : "this", label: t("sync.conflict.keepFile") },
    { keep: isHere ? "this" : "other", label: t("sync.conflict.deleteFile") },
  ];
};

async function resolve(
  conflict: SyncConflict,
  keep: "this" | "other" | "both",
): Promise<void> {
  const { projectId } = props;
  if (
    await run((api) =>
      api.resolve({ projectId, conflictId: conflict.id, keep }),
    )
  )
    emit("changed");
}

async function merge(conflict: SyncConflict): Promise<void> {
  const { projectId } = props;
  const started = await run((api) =>
    api.mergeWithAgent({
      projectId,
      conflictId: conflict.id,
      approvalMode: "auto-approve",
      locale: agentLocale(locale.value),
    }),
  );
  if (!started) return;
  merging.value = new Set(merging.value).add(conflict.id);
  toast.success(t("sync.conflict.merging"));
}
</script>

<template>
  <ItemGroup class="gap-2">
    <Item
      v-for="conflict in conflicts"
      :key="conflict.id"
      variant="muted"
      size="sm"
      data-testid="sync-conflict"
    >
      <ItemMedia variant="icon"><FileDiffIcon /></ItemMedia>
      <ItemContent class="min-w-0">
        <ItemTitle class="w-full">
          <span class="truncate">{{ displayPath(conflict.path) }}</span>
        </ItemTitle>
        <ItemDescription class="line-clamp-none">
          {{
            merging.has(conflict.id)
              ? t("sync.conflict.merging")
              : reason(conflict)
          }}
        </ItemDescription>
      </ItemContent>
      <ItemFooter
        v-if="!merging.has(conflict.id)"
        class="flex-wrap justify-start gap-2"
      >
        <Button
          v-if="conflict.kind === 'both-changed' && conflict.copyPath"
          type="button"
          size="sm"
          data-testid="sync-conflict-merge"
          :disabled="isBusy"
          @click="merge(conflict)"
        >
          <BotIcon data-icon="inline-start" />
          {{ t("sync.conflict.merge") }}
        </Button>
        <Button
          v-for="choice in choices(conflict)"
          :key="choice.keep"
          type="button"
          variant="outline"
          size="sm"
          :data-testid="`sync-conflict-${choice.keep}`"
          :disabled="isBusy"
          @click="resolve(conflict, choice.keep)"
        >
          {{ choice.label }}
        </Button>
      </ItemFooter>
    </Item>
  </ItemGroup>
</template>

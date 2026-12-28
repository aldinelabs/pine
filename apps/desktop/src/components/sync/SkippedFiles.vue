<script setup lang="ts">
import { FileIcon, FolderIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Switch } from "@/components/ui/switch";
import { useSyncPaths } from "@/composables/useSyncPaths";
import { formatBytes } from "@/lib/formatBytes";
import type { SkippedEntry, SyncChoice } from "@/shared/accountSync";

/**
 * What stays on this device, by the reason, with a switch to sync it anyway.
 * What was switched on stays listed, so it can be switched off again.
 */
const props = defineProps<{
  projectId: string;
  skipped: SkippedEntry[];
  choices: Record<string, SyncChoice>;
  disabled?: boolean;
}>();
const emit = defineEmits<{ choose: [entry: SkippedEntry, isOn: boolean] }>();
const { t, locale } = useI18n();
const { displayPath } = useSyncPaths(() => props.projectId);

/** Those that need a look come first. */
const ORDER = [
  "always",
  "secret",
  "large",
  "chosen",
  "project",
  "rebuildable",
  "temporary",
  "unreadable",
  "unsupported",
] as const;
/** Nothing the person chooses makes these readable. */
const FIXED = new Set<string>(["unreadable", "unsupported"]);
const MOST_ROWS = 50;

type Group = (typeof ORDER)[number];
interface Row extends SkippedEntry {
  isChosen: boolean;
}

const groups = computed(() => {
  const rows = new Map<Group, Row[]>();
  const add = (group: Group, row: Row) =>
    rows.set(group, [...(rows.get(group) ?? []), row]);
  const listed = new Set<string>();
  for (const entry of props.skipped) {
    listed.add(entry.path);
    add(entry.reason, {
      ...entry,
      isChosen: props.choices[entry.path] === "always",
    });
  }
  for (const [path, choice] of Object.entries(props.choices))
    if (choice === "always" && !listed.has(path))
      add("always", {
        path,
        reason: "chosen",
        isDirectory: false,
        files: 0,
        bytes: 0,
        isChosen: true,
      });
  return ORDER.flatMap((id) => {
    const all = rows.get(id);
    if (!all) return [];
    all.sort((left, right) => right.bytes - left.bytes);
    return [
      {
        id,
        rows: all.slice(0, MOST_ROWS),
        more: Math.max(0, all.length - MOST_ROWS),
      },
    ];
  });
});

const amount = (entry: SkippedEntry) =>
  entry.isDirectory
    ? t("sync.project.amount", {
        count: entry.files.toLocaleString(locale.value),
        size: formatBytes(entry.bytes, locale.value),
      })
    : formatBytes(entry.bytes, locale.value);
</script>

<template>
  <div class="flex flex-col gap-4" data-testid="sync-skipped">
    <section
      v-for="group in groups"
      :key="group.id"
      class="flex flex-col gap-1"
      :aria-label="t(`sync.reason.${group.id}`)"
    >
      <h4 class="text-xs text-muted-foreground">
        {{ t(`sync.reason.${group.id}`) }}
      </h4>
      <ul class="flex flex-col">
        <li
          v-for="entry in group.rows"
          :key="entry.path"
          class="flex min-h-9 items-center gap-2.5 text-sm"
          data-testid="sync-skipped-entry"
        >
          <component
            :is="entry.isDirectory ? FolderIcon : FileIcon"
            class="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1 truncate">
            {{ displayPath(entry.path) }}
          </span>
          <span
            v-if="entry.files || entry.bytes"
            class="shrink-0 text-xs text-muted-foreground tabular-nums"
          >
            {{ amount(entry) }}
          </span>
          <Switch
            v-if="!FIXED.has(group.id)"
            size="sm"
            :model-value="entry.isChosen"
            :disabled="disabled"
            :aria-label="
              t('sync.project.syncItem', { name: displayPath(entry.path) })
            "
            @update:model-value="(on: boolean) => emit('choose', entry, on)"
          />
        </li>
      </ul>
      <p v-if="group.more" class="text-xs text-muted-foreground">
        {{ t("sync.project.more", { count: group.more }) }}
      </p>
    </section>
  </div>
</template>

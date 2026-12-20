<script setup lang="ts">
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  SearchIcon,
} from "@lucide/vue";
import { useVirtualizer } from "@tanstack/vue-virtual";
import MarkdownRender, { type TableNode } from "markstream-vue";
import { computed, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import MarkdownTableExportMenu from "./MarkdownTableExportMenu.vue";
import { markdownTableData } from "./markdownTableData";

type MarkdownTableNode = InstanceType<typeof TableNode>["$props"]["node"];

const props = defineProps<{
  node: MarkdownTableNode;
  customId?: string;
  isDark?: boolean;
}>();
const open = defineModel<boolean>("open", { required: true });

const { t, locale } = useI18n();

const data = computed(() => markdownTableData(props.node));
const columnCount = computed(() => props.node.header.cells.length);

const query = ref("");
const sort = shallowRef<{ column: number; direction: "asc" | "desc" }>();

// Lower-cased once per table, not once per keystroke.
const searchText = computed(() =>
  data.value.rows.map((row) => row.join("\u0000").toLocaleLowerCase()),
);

/** Indexes into the table's rows, after the search and the sort. */
const visibleIndexes = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase();
  const indexes = data.value.rows
    .map((_, index) => index)
    .filter((index) => !needle || searchText.value[index]?.includes(needle));
  const order = sort.value;
  if (!order) return indexes;
  const collator = new Intl.Collator(locale.value, {
    numeric: true,
    sensitivity: "base",
  });
  const direction = order.direction === "asc" ? 1 : -1;
  return indexes.sort(
    (left, right) =>
      direction *
        collator.compare(
          data.value.rows[left]?.[order.column] ?? "",
          data.value.rows[right]?.[order.column] ?? "",
        ) || left - right,
  );
});

/** Ascending, then descending, then the table's own order. */
function toggleSort(column: number): void {
  const current = sort.value;
  if (current?.column !== column) sort.value = { column, direction: "asc" };
  else if (current.direction === "asc")
    sort.value = { column, direction: "desc" };
  else sort.value = undefined;
}

function sortState(column: number): "ascending" | "descending" | "none" {
  if (sort.value?.column !== column) return "none";
  return sort.value.direction === "asc" ? "ascending" : "descending";
}

// What the export writes: the rows as the dialog shows them.
function exportedTable() {
  return {
    header: data.value.header,
    rows: visibleIndexes.value.map((index) => data.value.rows[index] ?? []),
  };
}

const scrollElement = ref<HTMLElement | null>(null);
const virtualizer = useVirtualizer(
  computed(() => ({
    count: visibleIndexes.value.length,
    estimateSize: () => 41,
    getItemKey: (index: number) => visibleIndexes.value[index] ?? index,
    getScrollElement: () => scrollElement.value,
    overscan: 12,
  })),
);
const virtualRows = computed(() =>
  virtualizer.value.getVirtualItems().flatMap((item) => {
    const rowIndex = visibleIndexes.value[item.index];
    const row = rowIndex === undefined ? undefined : props.node.rows[rowIndex];
    return row && rowIndex !== undefined ? [{ item, row, rowIndex }] : [];
  }),
);
const paddingTop = computed(() => virtualRows.value[0]?.item.start ?? 0);
const paddingBottom = computed(() => {
  const last = virtualRows.value.at(-1);
  return last ? virtualizer.value.getTotalSize() - last.item.end : 0;
});

function measureRow(target: unknown): void {
  const element =
    target instanceof Element
      ? target
      : (target as { $el?: unknown } | null)?.$el;
  if (element instanceof Element) virtualizer.value.measureElement(element);
}

// A new search or sort starts from the top instead of somewhere in the middle.
watch([query, sort], () => scrollElement.value?.scrollTo({ top: 0 }));
watch(open, (isOpen) => {
  if (isOpen) return;
  query.value = "";
  sort.value = undefined;
});

function alignment(align?: "left" | "right" | "center"): string {
  return cn(
    align === "right"
      ? "text-right"
      : align === "center"
        ? "text-center"
        : "text-left",
  );
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      data-testid="markdown-table-dialog"
      class="flex h-[min(85vh,60rem)] w-[min(94vw,90rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
    >
      <DialogHeader class="gap-1 px-6 pt-6 pr-16 pb-4">
        <DialogTitle>{{ t("markdown.table.dialogTitle") }}</DialogTitle>
        <DialogDescription>
          {{
            t("markdown.table.dialogDescription", {
              rows: data.rows.length,
              columns: columnCount,
            })
          }}
        </DialogDescription>
      </DialogHeader>
      <div class="flex items-center gap-3 border-b px-6 pb-4">
        <InputGroup class="max-w-sm">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            v-model="query"
            data-testid="markdown-table-search"
            type="search"
            :placeholder="t('markdown.table.search')"
            :aria-label="t('markdown.table.search')"
          />
        </InputGroup>
        <span
          v-if="query.trim()"
          class="text-muted-foreground text-sm tabular-nums"
          data-testid="markdown-table-matches"
        >
          {{
            t("markdown.table.matches", {
              count: visibleIndexes.length,
              total: data.rows.length,
            })
          }}
        </span>
        <div class="ml-auto">
          <MarkdownTableExportMenu :table="exportedTable" />
        </div>
      </div>
      <div
        ref="scrollElement"
        class="markdown-table-dialog min-h-0 flex-1 overflow-auto [&>[data-slot=table-container]]:overflow-visible"
      >
        <Table>
          <TableHeader class="bg-muted sticky top-0 z-10">
            <TableRow class="hover:bg-muted">
              <TableHead
                class="text-muted-foreground w-px px-4 py-3 text-right tabular-nums"
              >
                #
              </TableHead>
              <TableHead
                v-for="(cell, index) in node.header.cells"
                :key="index"
                class="px-2 py-1.5"
                :class="alignment(cell.align)"
                :aria-sort="sortState(index)"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  class="font-medium"
                  data-testid="markdown-table-sort"
                  :aria-label="
                    t('markdown.table.sortBy', {
                      column: data.header[index] || index + 1,
                    })
                  "
                  @click="toggleSort(index)"
                >
                  <MarkdownRender
                    class="table-cell-content"
                    :nodes="cell.children"
                    :custom-id="customId"
                    :is-dark="isDark"
                    :final="!node.loading"
                    :smooth-streaming="false"
                    html-policy="escape"
                    mode="chat"
                  />
                  <ArrowUpIcon
                    v-if="sortState(index) === 'ascending'"
                    data-icon="inline-end"
                    aria-hidden="true"
                  />
                  <ArrowDownIcon
                    v-else-if="sortState(index) === 'descending'"
                    data-icon="inline-end"
                    aria-hidden="true"
                  />
                  <ArrowUpDownIcon
                    v-else
                    data-icon="inline-end"
                    class="text-muted-foreground opacity-60"
                    aria-hidden="true"
                  />
                </Button>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody class="[&>tr:nth-child(even):not(:hover)]:bg-muted/30">
            <tr v-if="paddingTop > 0" aria-hidden="true">
              <td
                :colspan="columnCount + 1"
                class="p-0"
                :style="{ height: `${paddingTop}px` }"
              />
            </tr>
            <TableRow
              v-for="{ item, row, rowIndex } in virtualRows"
              :key="rowIndex"
              :ref="measureRow"
              :data-index="item.index"
              data-testid="markdown-table-dialog-row"
            >
              <TableCell
                class="text-muted-foreground px-4 py-3 text-right align-top tabular-nums"
              >
                {{ rowIndex + 1 }}
              </TableCell>
              <TableCell
                v-for="(cell, cellIndex) in row.cells"
                :key="cellIndex"
                class="max-w-md min-w-24 px-4 py-3 align-top whitespace-normal"
                :class="alignment(cell.align)"
              >
                <MarkdownRender
                  class="table-cell-content"
                  :nodes="cell.children"
                  :custom-id="customId"
                  :is-dark="isDark"
                  :final="!node.loading"
                  :smooth-streaming="false"
                  html-policy="escape"
                  mode="chat"
                />
              </TableCell>
            </TableRow>
            <tr v-if="paddingBottom > 0" aria-hidden="true">
              <td
                :colspan="columnCount + 1"
                class="p-0"
                :style="{ height: `${paddingBottom}px` }"
              />
            </tr>
            <TableRow
              v-if="!visibleIndexes.length"
              class="hover:bg-transparent"
            >
              <TableCell
                :colspan="columnCount + 1"
                class="text-muted-foreground h-24 text-center"
              >
                {{ t("markdown.table.noMatches") }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
/* Inline Markdown must inherit the native Table cell's font and whitespace. */
.table-cell-content {
  display: contents;
  font: inherit;
}

.table-cell-content :deep(.node-slot),
.table-cell-content :deep(.node-content) {
  display: contents;
}

.table-cell-content :deep(.text-node) {
  white-space: inherit;
}

.markdown-table-dialog :deep(code.inline-code) {
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>

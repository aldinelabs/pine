<script setup lang="ts">
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  SearchIcon,
} from "@lucide/vue";
import { useResizeObserver } from "@vueuse/core";
import {
  computed,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import MarkdownRender, { type TableNode } from "markstream-vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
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
import {
  markdownTableData,
  sortedRowIndexes,
  type TableSort,
  VISIBLE_ROW_COUNT,
} from "./markdownTableData";

type MarkdownTableNode = InstanceType<typeof TableNode>["$props"]["node"];

const props = defineProps<{
  node: MarkdownTableNode;
  customId?: string;
  isDark?: boolean;
}>();

/**
 * What the cells resolved to beyond their own source: node types plus link,
 * image and reference targets. A table's `raw` can stay the same while text
 * elsewhere in the message changes how it parses (a footnote or link
 * reference definition that streams in later), so the memo key covers that.
 */
function resolvedShape(value: unknown): string {
  if (Array.isArray(value)) return value.map(resolvedShape).join(",");
  if (!value || typeof value !== "object") return "";
  const node = value as Record<string, unknown>;
  let shape = typeof node.type === "string" ? node.type : "";
  for (const key of ["href", "src", "id", "label"]) {
    const field = node[key];
    if (typeof field === "string") shape += `|${key}=${field}`;
  }
  const nested = [node.header, node.rows, node.cells, node.children]
    .filter((child) => child !== undefined)
    .map(resolvedShape)
    .join(";");
  return nested ? `${shape}(${nested})` : shape;
}

// markstream re-creates this node on every parse of a streaming block, so a
// finished table would re-render each of its per-cell renderers per flush.
// `contentKey` covers everything the node contributes to the output; the
// template renders `renderedNode`, which is replaced only when that key
// changes. The slot bodies below run inside the Table components' own render
// effects, so reading `props.node` there would re-render every cell on every
// parse whatever the memo says.
const contentKey = computed(() =>
  JSON.stringify([
    props.node.raw,
    props.node.loading,
    resolvedShape(props.node),
  ]),
);
const renderedNode = shallowRef<MarkdownTableNode>(props.node);
watch(
  contentKey,
  () => {
    renderedNode.value = props.node;
  },
  { flush: "sync" },
);
const { t, locale } = useI18n();

/** A table with more rows than fit shows them in its own scrolling box. */
const scrollable = computed(
  () => renderedNode.value.rows.length > VISIBLE_ROW_COUNT,
);

// Plain text of every cell, for search, sort and export.
const data = computed(() => markdownTableData(renderedNode.value));
const query = ref("");
const sort = shallowRef<TableSort>();

/** Indexes into the table's rows, after the search and the sort. */
const rowIndexes = computed(() =>
  sortedRowIndexes(data.value, query.value, sort.value, locale.value),
);
const visibleRows = computed(() =>
  rowIndexes.value.flatMap((index) => {
    const row = renderedNode.value.rows[index];
    return row ? [{ index, row }] : [];
  }),
);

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

// What an export writes: the rows as the table shows them.
function exportedTable() {
  return {
    header: data.value.header,
    align: data.value.align,
    rows: rowIndexes.value.map((index) => data.value.rows[index] ?? []),
  };
}

// The box is as tall as the header and the first rows it shows, so exactly
// that many rows are in view whatever their height; the rest scroll inside.
const scrollElement = useTemplateRef<HTMLElement>("scrollElement");
const maxHeight = ref<number>();
const headerHeight = ref(0);
// A horizontal scrollbar that takes space (not an overlay one) sits inside
// the box's bottom edge; the bottom fade ends above it.
const scrollbarHeight = ref(0);
function measure(): void {
  const box = scrollElement.value;
  scrollbarHeight.value = box ? box.offsetHeight - box.clientHeight : 0;
  // Unrounded: the fade must start exactly at the header's bottom edge. A
  // rounded-up height left a sliver of unfaded row below the header.
  headerHeight.value =
    box?.querySelector(":scope thead")?.getBoundingClientRect().height ?? 0;
  const rows = box?.querySelectorAll(":scope tbody > tr");
  const last = rows?.[VISIBLE_ROW_COUNT - 1];
  if (!box || !scrollable.value || !last || rows.length <= VISIBLE_ROW_COUNT) {
    maxHeight.value = undefined;
    return;
  }
  const height = Math.ceil(
    last.getBoundingClientRect().bottom -
      box.getBoundingClientRect().top +
      box.scrollTop +
      scrollbarHeight.value,
  );
  if (height > 0) maxHeight.value = height;
}
onMounted(measure);
onUpdated(measure);
useResizeObserver(
  () => scrollElement.value?.firstElementChild as HTMLElement | undefined,
  measure,
);
// A new search or sort starts from the top instead of somewhere in the middle.
watch([query, sort], () => scrollElement.value?.scrollTo?.({ top: 0 }));

// Every input of the template: the node's content, `customId`, `isDark`, the
// search, the sort and the measured height.
const memoKey = computed(() => [
  contentKey.value,
  props.customId,
  props.isDark,
  query.value,
  sort.value,
  maxHeight.value,
  headerHeight.value,
  scrollbarHeight.value,
]);

function alignment(align?: "left" | "right" | "center"): string {
  return cn(
    align === "right"
      ? "text-right"
      : align === "center"
        ? "text-center"
        : "text-left",
  );
}

function headerAlignment(align?: "left" | "right" | "center"): string {
  return align === "right"
    ? "flex-row-reverse"
    : align === "center"
      ? "justify-center"
      : "";
}
</script>

<template>
  <div v-memo="memoKey" data-slot="markdown-table" class="markdown-table my-6">
    <div
      v-if="scrollable"
      data-slot="markdown-table-toolbar"
      class="flex items-center gap-2 pb-2"
    >
      <InputGroup class="h-8 w-44">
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
        class="text-muted-foreground ml-auto text-sm tabular-nums"
        data-testid="markdown-table-count"
      >
        {{
          query.trim()
            ? t("markdown.table.matches", {
                count: rowIndexes.length,
                total: renderedNode.rows.length,
              })
            : t("markdown.table.rows", { total: renderedNode.rows.length })
        }}
      </span>
      <MarkdownTableExportMenu :table="exportedTable" />
    </div>
    <div
      ref="scrollElement"
      data-slot="markdown-table-scroll"
      class="markdown-table-scroll overflow-auto overscroll-x-none rounded-lg"
      :class="
        maxHeight
          ? 'markdown-table-scroll-fade scroll-fade-y focus-visible:ring-ring/50 outline-none focus-visible:ring-3'
          : undefined
      "
      :style="
        maxHeight
          ? {
              maxHeight: `${maxHeight}px`,
              '--markdown-table-header': `${headerHeight}px`,
              '--markdown-table-scrollbar': `${scrollbarHeight}px`,
            }
          : undefined
      "
      :tabindex="scrollable ? 0 : undefined"
    >
      <Table>
        <TableHeader class="bg-muted sticky top-0 z-10 [&_tr]:border-b-0">
          <TableRow class="hover:bg-muted">
            <TableHead
              v-for="(cell, index) in renderedNode.header.cells"
              :key="index"
              class="px-2 py-1.5 shadow-[inset_0_-1px_0_var(--border)]"
              :class="alignment(cell.align)"
              :aria-sort="sortState(index)"
            >
              <Button
                variant="ghost"
                size="sm"
                class="group/sort w-full justify-start font-medium"
                :class="headerAlignment(cell.align)"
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
                  :final="!renderedNode.loading"
                  :smooth-streaming="false"
                  html-policy="escape"
                  mode="chat"
                />
                <ArrowUpIcon
                  v-if="sortState(index) === 'ascending'"
                  aria-hidden="true"
                />
                <ArrowDownIcon
                  v-else-if="sortState(index) === 'descending'"
                  aria-hidden="true"
                />
                <ArrowUpDownIcon
                  v-else
                  class="text-muted-foreground opacity-0 transition-opacity group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100"
                  aria-hidden="true"
                />
              </Button>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody class="[&>tr:nth-child(even):not(:hover)]:bg-muted/30">
          <TableRow
            v-for="{ index, row } in visibleRows"
            :key="index"
            data-testid="markdown-table-row"
          >
            <TableCell
              v-for="(cell, cellIndex) in row.cells"
              :key="cellIndex"
              class="px-4 py-3"
              :class="alignment(cell.align)"
            >
              <MarkdownRender
                class="table-cell-content"
                :nodes="cell.children"
                :custom-id="customId"
                :is-dark="isDark"
                :final="!renderedNode.loading"
                :smooth-streaming="false"
                html-policy="escape"
                mode="chat"
              />
            </TableCell>
          </TableRow>
          <TableRow
            v-if="!visibleRows.length && renderedNode.rows.length"
            class="hover:bg-transparent"
          >
            <TableCell
              :colspan="renderedNode.header.cells.length"
              class="text-muted-foreground h-24 text-center"
            >
              {{ t("markdown.table.noMatches") }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>

<style scoped>
/* markstream's stylesheet is not in a cascade layer, so its own copy of
   `.overflow-x-auto` and its button reset outrank Tailwind's layered
   utilities. The Table's container must not scroll, or it, not this box,
   would hold the sticky header; and the toolbar's shadcn buttons get their
   own utilities back. */
.markdown-table-scroll > :deep([data-slot="table-container"]) {
  overflow: visible;
}

.markdown-table :deep([data-slot="markdown-table-toolbar"] button),
.markdown-table :deep([data-testid="markdown-table-sort"]) {
  appearance: revert-layer;
  background: revert-layer;
  border: revert-layer;
  font: revert-layer;
  color: revert-layer;
}

/* shadcn's scroll-fade-y, with the top fade starting below the sticky header
   and the bottom fade ending above a horizontal scrollbar, so neither the
   header nor the scrollbar fades. */
.markdown-table-scroll-fade {
  --scroll-fade-mask: linear-gradient(
    to bottom,
    #000 0,
    #000 var(--markdown-table-header, 0px),
    transparent var(--markdown-table-header, 0px),
    #000 calc(var(--markdown-table-header, 0px) + var(--scroll-fade-t, 0px)),
    #000
      calc(
        100% - var(--markdown-table-scrollbar, 0px) - var(--scroll-fade-b, 0px)
      ),
    transparent calc(100% - var(--markdown-table-scrollbar, 0px)),
    #000 calc(100% - var(--markdown-table-scrollbar, 0px)),
    #000 100%
  );
}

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

/* Keep code wrapping at normal line-break opportunities (such as path
   separators) without inheriting MarkdownContent's anywhere wrapping. */
.markdown-table :deep(code.inline-code) {
  white-space: normal;
  overflow-wrap: normal;
  word-break: normal;
}
</style>

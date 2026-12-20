<script setup lang="ts">
import { DownloadIcon } from "@lucide/vue";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TableData, TableExportFormat } from "@/lib/tableExport";
import { useMarkdownTableExport } from "./useMarkdownTableExport";

const props = defineProps<{
  /** Read when an export starts, so a streaming table exports what it has. */
  table: () => TableData;
}>();

const { t } = useI18n();
const { exportMarkdownTable } = useMarkdownTableExport();
const exporting = ref(false);

async function exportAs(format: TableExportFormat): Promise<void> {
  exporting.value = true;
  try {
    await exportMarkdownTable(props.table(), format);
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="outline"
        size="sm"
        data-testid="markdown-table-export"
        :disabled="exporting"
      >
        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
        {{ t("markdown.table.export") }}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem
        data-testid="markdown-table-export-csv"
        @select="exportAs('csv')"
      >
        {{ t("markdown.table.exportCsv") }}
      </DropdownMenuItem>
      <DropdownMenuItem
        data-testid="markdown-table-export-xlsx"
        @select="exportAs('xlsx')"
      >
        {{ t("markdown.table.exportExcel") }}
      </DropdownMenuItem>
      <DropdownMenuItem
        data-testid="markdown-table-export-jpg"
        @select="exportAs('jpg')"
      >
        {{ t("markdown.table.exportJpg") }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

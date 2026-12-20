import { toast } from "vue-sonner";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import {
  exportTable,
  type TableData,
  type TableExportFormat,
} from "@/lib/tableExport";
import { TableImageTooLargeError } from "@/lib/tableImage";

function timestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

/** Saves a Markdown table as CSV or Excel through a save dialog or download. */
export function useMarkdownTableExport() {
  const { t } = useI18n();

  async function exportMarkdownTable(
    table: TableData,
    format: TableExportFormat,
  ): Promise<boolean> {
    try {
      const file = await exportTable(
        table,
        format,
        `table-${timestamp(new Date())}`,
      );
      const result = await window.pine.saveExportedFile({
        fileName: file.fileName,
        data: file.data,
      });
      if (result.saved) toast.success(t("markdown.table.exportSuccess"));
      return result.saved;
    } catch (error) {
      handleError(error, {
        id: "markdown.table.export",
        title: t("markdown.table.exportFailedTitle"),
        description:
          error instanceof TableImageTooLargeError
            ? t("markdown.table.exportTooLarge")
            : t("markdown.table.exportFailedDescription"),
      });
      return false;
    }
  }

  return { exportMarkdownTable };
}

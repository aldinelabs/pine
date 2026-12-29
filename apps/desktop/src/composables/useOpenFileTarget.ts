import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { operateFileTarget } from "@/lib/filePreviewTarget";
import type { FilePreviewTarget } from "@/shared/projectFiles";

/**
 * Opens a previewed file with the system's default application; in a browser
 * the client downloads it instead.
 */
export function useOpenFileTarget() {
  const { t } = useI18n();
  return async function openWithDefaultApplication(
    target: FilePreviewTarget,
  ): Promise<void> {
    try {
      await operateFileTarget(target, "open");
    } catch (error) {
      handleError(error, {
        id: "project.preview.open-default",
        title: t("project.preview.openDefaultFailed"),
      });
    }
  };
}
